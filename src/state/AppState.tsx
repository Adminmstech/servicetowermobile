import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState as RNAppState, Linking } from 'react-native';
import { ApiError, errorMessage, refreshSession, session } from '../api/client';
import { apiEvents } from '../api/events';
import { flags, secureStore } from '../api/secureStore';
import { askPushPermission, onPushOpened, onPushReceived, onPushTokenChange, pushAvailable, pushPermission, pushToken } from '../native/push';
import { routePush } from '../navigation/pushRouting';
import { api } from '../api/client';
import { appApi, authApi, chatApi, meApi, notificationsApi } from '../api/services';
import type { AppConfig, AuthResponse, Category, DateMode, Place, Role, TimeOfDay, User } from '../api/types';

/* ---------- Job draft (Post a job wizard; submitted once at the end) ---------- */

export type DraftPhoto = {
  localId: string;
  uri: string;
  type?: string;
  size?: number;
  key?: string;
  status: 'uploading' | 'done' | 'error';
  /** 0–1 while uploading. */
  progress?: number;
  error?: string;
};

export type JobDraft = {
  title: string;
  categoryId: string | null;
  dateMode: DateMode;
  /** YYYY-MM-DD in the job's local time; null when flexible. */
  date: string | null;
  timeOfDay: TimeOfDay | null;
  place: Place | null;
  streetAddress: string;
  description: string;
  budgetCents: number;
  photos: DraftPhoto[];
};

const emptyDraft = (place: Place | null = null): JobDraft => ({
  title: '',
  categoryId: null,
  dateMode: 'before',
  date: null,
  timeOfDay: null,
  place,
  streetAddress: '',
  description: '',
  budgetCents: 25000,
  photos: [],
});

/* ---------- Session ---------- */

export type Status = 'booting' | 'signedOut' | 'signedIn';
export type Block =
  | { kind: 'update'; storeUrl?: string; message?: string }
  | { kind: 'maintenance'; message?: string }
  | { kind: 'suspended'; message?: string }
  | { kind: 'offline'; message: string };

type Ctx = {
  status: Status;
  block: Block | null;
  config: AppConfig;
  categories: Category[];
  user: User | null;
  signIn: (auth: AuthResponse) => Promise<void>;
  signOut: (opts?: { remote?: boolean }) => Promise<void>;
  refreshUser: () => Promise<void>;
  /**
   * Offer push notifications at a natural moment (after posting a first job or sending a first quote).
   * Asks at most once; does nothing when push is off or already decided.
   */
  offerPush: () => void;
  /** Unread counts for the bell (notifications) and the Chat tab (messages). */
  badges: Badges;
  refreshBadges: () => void;
  /** Apply a `user` object the API just returned (e.g. after changing the avatar). */
  setUser: (u: User) => void;
  switchRole: (role: Role) => Promise<void>;
  setHomePlace: (place: Place) => Promise<void>;
  retryBoot: () => void;
  draft: JobDraft;
  setDraft: (d: Partial<JobDraft> | ((prev: JobDraft) => Partial<JobDraft>)) => void;
  resetDraft: () => void;
  /** Result of the location picker when choosing a tradie service area. */
  pickedServiceArea: Place | null;
  setPickedServiceArea: (p: Place | null) => void;
};

export type Badges = { notifications: number; messages: number };

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('booting');
  const [block, setBlock] = useState<Block | null>(null);
  const [config, setConfig] = useState<AppConfig>({});
  const [categories, setCategories] = useState<Category[]>([]);
  const [user, setUserState] = useState<User | null>(null);
  const [draft, setDraftState] = useState<JobDraft>(emptyDraft());
  const [pickedServiceArea, setPickedServiceArea] = useState<Place | null>(null);
  const [bootKey, setBootKey] = useState(0);
  const [badges, setBadges] = useState<Badges>({ notifications: 0, messages: 0 });
  const recommendShown = useRef(false);

  const userRef = useRef<User | null>(null);
  userRef.current = user;
  const switchRoleRef = useRef<((r: Role) => Promise<void>) | null>(null);

  const configRef = useRef<AppConfig>({});
  configRef.current = config;

  /** PUT /devices/current with the FCM token when push is allowed; clears the server's token when it isn't. */
  const registerDevice = async () => {
    try {
      const pushOn = !!configRef.current.features?.push;
      const token = pushOn && (await pushPermission()) === 'granted' ? await pushToken() : null;
      const r = await appApi.registerDevice(token);
      if (!token && r.data?.pushEnabled) await appApi.removePushToken();
    } catch {
      // Device registration is best-effort.
    }
  };

  // Launch sequence.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus('booting');
      setBlock(null);
      await secureStore.getDeviceId();

      let cfg: AppConfig = {};
      try {
        cfg = (await appApi.config()).data ?? {};
      } catch (e) {
        if (e instanceof ApiError && (e.code === 'NETWORK_ERROR' || e.code === 'TIMEOUT')) {
          if (!cancelled) setBlock({ kind: 'offline', message: e.message });
          return;
        }
        // Server-side config problem: carry on with defaults rather than locking people out.
      }
      if (cancelled) return;
      configRef.current = cfg;
      setConfig(cfg);

      if (cfg.update?.required) return setBlock({ kind: 'update', storeUrl: cfg.update.storeUrl ?? undefined, message: cfg.update.message });
      if (cfg.maintenance?.enabled) {
        return setBlock({ kind: 'maintenance', message: cfg.maintenance.message ?? undefined });
      }
      if (cfg.update?.recommended && !recommendShown.current) {
        recommendShown.current = true;
        Alert.alert('Update available', cfg.update.message ?? 'A newer version of TradeMate is available.', [
          { text: 'Not now', style: 'cancel' },
          ...(cfg.update.storeUrl ? [{ text: 'Update', onPress: () => Linking.openURL(cfg.update!.storeUrl!) }] : []),
        ]);
      }

      let cats = cfg.categories ?? [];
      if (!cats.length) {
        cats = await api.get<Category[]>('/categories', undefined, { auth: false }).then(r => r.data ?? [], () => []);
      }
      if (!cancelled) setCategories(cats);

      if ((await secureStore.getRefreshToken()) && (await refreshSession())) {
        try {
          const me = await meApi.get();
          if (cancelled) return;
          setUserState(me.data);
          setDraftState(emptyDraft(me.data.homePlace ?? null));
          setStatus('signedIn');
          registerDevice();
          return;
        } catch {
          // fall through to signed out
        }
      }
      if (!cancelled) setStatus('signedOut');
    })();
    return () => {
      cancelled = true;
    };
  }, [bootKey]);

  // Signals from the network layer.
  useEffect(
    () =>
      apiEvents.on(e => {
        if (e.type === 'signedOut') {
          setUserState(null);
          setStatus('signedOut');
        } else if (e.type === 'suspended') {
          setBlock({ kind: 'suspended', message: e.message });
        } else if (e.type === 'updateRequired') {
          setBlock({ kind: 'update', storeUrl: e.storeUrl, message: e.message });
        } else if (e.type === 'roleNotAllowed') {
          const current = userRef.current?.activeRole;
          if (!current) return;
          const other: Role = current === 'poster' ? 'tasker' : 'poster';
          Alert.alert('Switch mode?', e.message, [
            { text: 'Not now', style: 'cancel' },
            {
              text: other === 'tasker' ? 'Switch to tradie mode' : 'Switch to customer mode',
              onPress: () => switchRoleRef.current?.(other).catch(err => Alert.alert('Couldn’t switch mode', errorMessage(err))),
            },
          ]);
        }
      }),
    [],
  );

  // Feature flags and maintenance can change while the app is open (e.g. a backend deploy):
  // re-read /app/config when the app comes back to the foreground, at most once a minute.
  const configFetchedAt = useRef(0);
  useEffect(() => {
    if (status !== 'signedIn') return;
    configFetchedAt.current = Date.now();
    const refresh = async () => {
      if (Date.now() - configFetchedAt.current < 60_000) return;
      configFetchedAt.current = Date.now();
      try {
        const cfg = (await appApi.config()).data;
        if (!cfg) return;
        const before = JSON.stringify(configRef.current.features ?? {});
        configRef.current = cfg;
        setConfig(cfg);
        if (cfg.update?.required) setBlock({ kind: 'update', storeUrl: cfg.update.storeUrl ?? undefined, message: cfg.update.message });
        else if (cfg.maintenance?.enabled) setBlock({ kind: 'maintenance', message: cfg.maintenance.message ?? undefined });
        // Push just turned on: send the token now.
        if (before !== JSON.stringify(cfg.features ?? {})) registerDevice();
      } catch {
        // Keep the config we have.
      }
    };
    const sub = RNAppState.addEventListener('change', s => s === 'active' && refresh());
    const timer = setInterval(refresh, 5 * 60_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [status]);

  // Push: keep the server's token current, and open the right screen when a notification is tapped.
  useEffect(() => {
    if (status !== 'signedIn' || !config.features?.push) return;
    const offToken = onPushTokenChange(token => {
      appApi.registerDevice(token).catch(() => undefined);
    });
    const offOpen = onPushOpened(routePush);
    return () => {
      offToken();
      offOpen();
    };
  }, [status, config.features?.push]);

  const refreshBadges = useCallback(async () => {
    const f = configRef.current.features ?? {};
    const count = (p: Promise<{ data: { unread: number } }>) => p.then(r => r.data?.unread ?? 0, () => undefined);
    const [n, m] = await Promise.all([f.notifications ? count(notificationsApi.unreadCount()) : 0, f.chat ? count(chatApi.unreadCount()) : 0]);
    setBadges(prev => {
      const next = { notifications: n ?? prev.notifications, messages: m ?? prev.messages };
      return next.notifications === prev.notifications && next.messages === prev.messages ? prev : next;
    });
  }, []);

  // Keep the badges fresh: on sign-in, every minute, when the app comes back, and when a push arrives.
  useEffect(() => {
    if (status !== 'signedIn') {
      setBadges({ notifications: 0, messages: 0 });
      return;
    }
    refreshBadges();
    const timer = setInterval(refreshBadges, 60_000);
    const sub = RNAppState.addEventListener('change', s => s === 'active' && refreshBadges());
    const offPush = onPushReceived(() => refreshBadges());
    return () => {
      clearInterval(timer);
      sub.remove();
      offPush();
    };
  }, [status, config.features?.notifications, config.features?.chat, refreshBadges]);

  const offerPush = useCallback(async () => {
    if (!configRef.current.features?.push || !pushAvailable()) return;
    if ((await pushPermission()) !== 'undetermined' || (await flags.get('pushAsked'))) return;
    await flags.set('pushAsked');
    const tradie = userRef.current?.activeRole === 'tasker';
    Alert.alert(
      'Get notified?',
      tradie
        ? 'We’ll let you know when a customer books you or your quote changes.'
        : 'We’ll let you know when tradies send quotes and when your job is booked.',
      [
        { text: 'Not now', style: 'cancel' },
        {
          text: 'Turn on',
          onPress: async () => {
            if (await askPushPermission()) registerDevice();
          },
        },
      ],
    );
  }, []);

  // Ask once after sign-in (not only after a first quote), so quotes and messages can reach the phone.
  useEffect(() => {
    if (status !== 'signedIn' || !config.features?.push) return;
    const t = setTimeout(offerPush, 1500);
    return () => clearTimeout(t);
  }, [status, config.features?.push, offerPush]);

  const signIn = useCallback(async (auth: AuthResponse) => {
    await session.save(auth);
    setUserState(auth.user);
    setDraftState(emptyDraft(auth.user.homePlace ?? null));
    setStatus('signedIn');
    registerDevice();
  }, []);

  const signOut = useCallback(async (opts?: { remote?: boolean }) => {
    if (opts?.remote !== false) await authApi.logout().catch(() => undefined);
    await session.clear();
    setUserState(null);
    setStatus('signedOut');
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await meApi.get();
    setUserState(me.data);
  }, []);

  const switchRole = useCallback(async (role: Role) => {
    const r = await meApi.switchRole(role);
    if (r.data && (r.data as User).activeRole) setUserState(r.data);
    else setUserState((await meApi.get()).data);
  }, []);

  switchRoleRef.current = switchRole;

  const setHomePlace = useCallback(async (place: Place) => {
    const r = await meApi.setHomePlace(place);
    setUserState(prev => (r.data && (r.data as User).id ? r.data : prev ? { ...prev, homePlace: place } : prev));
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      status,
      block,
      config,
      categories,
      user,
      signIn,
      signOut,
      refreshUser,
      offerPush,
      badges,
      refreshBadges,
      setUser: setUserState,
      switchRole,
      setHomePlace,
      retryBoot: () => setBootKey(k => k + 1),
      draft,
      setDraft: d => setDraftState(prev => ({ ...prev, ...(typeof d === 'function' ? d(prev) : d) })),
      resetDraft: () => setDraftState(emptyDraft(user?.homePlace ?? null)),
      pickedServiceArea,
      setPickedServiceArea,
    }),
    [status, block, config, categories, user, signIn, signOut, refreshUser, offerPush, badges, refreshBadges, switchRole, setHomePlace, draft, pickedServiceArea],
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
