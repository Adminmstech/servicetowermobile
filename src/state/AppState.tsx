import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { ApiError, refreshSession, session } from '../api/client';
import { apiEvents } from '../api/events';
import { secureStore } from '../api/secureStore';
import { api } from '../api/client';
import { appApi, authApi, meApi } from '../api/services';
import type { AppConfig, AuthResponse, Category, DateMode, Place, Role, TimeOfDay, User } from '../api/types';

/* ---------- Job draft (Post a job wizard; submitted once at the end) ---------- */

export type DraftPhoto = { localId: string; uri: string; type?: string; key?: string; status: 'uploading' | 'done' | 'error' };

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
  const recommendShown = useRef(false);

  const registerDevice = () => appApi.registerDevice().catch(() => undefined);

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
      setConfig(cfg);

      if (cfg.update?.required) return setBlock({ kind: 'update', storeUrl: cfg.update.storeUrl, message: cfg.update.message });
      if (cfg.maintenance && (cfg.maintenance.enabled || cfg.maintenance.active)) {
        return setBlock({ kind: 'maintenance', message: cfg.maintenance.message });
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
        }
      }),
    [],
  );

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
      switchRole,
      setHomePlace,
      retryBoot: () => setBootKey(k => k + 1),
      draft,
      setDraft: d => setDraftState(prev => ({ ...prev, ...(typeof d === 'function' ? d(prev) : d) })),
      resetDraft: () => setDraftState(emptyDraft(user?.homePlace ?? null)),
      pickedServiceArea,
      setPickedServiceArea,
    }),
    [status, block, config, categories, user, signIn, signOut, refreshUser, switchRole, setHomePlace, draft, pickedServiceArea],
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
