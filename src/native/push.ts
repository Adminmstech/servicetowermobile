/**
 * Push notifications through Firebase Cloud Messaging (project servicetower-a3b4f).
 *
 * Everything here is a no-op when Firebase isn't configured in the build (no google-services.json /
 * GoogleService-Info.plist), so the app keeps working without push.
 */
import { PermissionsAndroid, Platform } from 'react-native';
import { getApps } from '@react-native-firebase/app';
import {
  AuthorizationStatus,
  getInitialNotification,
  getMessaging,
  getToken,
  hasPermission,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  requestPermission,
} from '@react-native-firebase/messaging';

export type PushData = { type?: string; taskId?: string; offerId?: string; [k: string]: unknown };
export type PushPermission = 'granted' | 'denied' | 'undetermined';

function messaging() {
  try {
    return getApps().length ? getMessaging() : null;
  } catch {
    return null;
  }
}

/** Android 13+ needs the runtime POST_NOTIFICATIONS permission; older Android grants it at install. */
const androidNeedsRuntime = () => Platform.OS === 'android' && Number(Platform.Version) >= 33;

export const pushAvailable = () => messaging() !== null;

export async function pushPermission(): Promise<PushPermission> {
  const m = messaging();
  if (!m) return 'denied';
  try {
    if (Platform.OS === 'android') {
      if (!androidNeedsRuntime()) return 'granted';
      return (await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)) ? 'granted' : 'undetermined';
    }
    const s = await hasPermission(m);
    if (s === AuthorizationStatus.AUTHORIZED || s === AuthorizationStatus.PROVISIONAL) return 'granted';
    return s === AuthorizationStatus.NOT_DETERMINED ? 'undetermined' : 'denied';
  } catch {
    return 'denied';
  }
}

/** Shows the OS prompt. Resolves true when notifications are allowed. */
export async function askPushPermission(): Promise<boolean> {
  const m = messaging();
  if (!m) return false;
  try {
    if (Platform.OS === 'android') {
      if (!androidNeedsRuntime()) return true;
      const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
      return r === PermissionsAndroid.RESULTS.GRANTED;
    }
    const s = await requestPermission(m);
    return s === AuthorizationStatus.AUTHORIZED || s === AuthorizationStatus.PROVISIONAL;
  } catch {
    return false;
  }
}

/** The FCM token, or null when push isn't set up or allowed. */
export async function pushToken(): Promise<string | null> {
  const m = messaging();
  if (!m) return null;
  try {
    return (await getToken(m)) || null;
  } catch {
    return null;
  }
}

export function onPushTokenChange(cb: (token: string) => void): () => void {
  const m = messaging();
  return m ? onTokenRefresh(m, cb) : () => undefined;
}

/** Calls `cb` with the notification's `data` when the user taps one (app in background or cold start). */
export function onPushOpened(cb: (data: PushData) => void): () => void {
  const m = messaging();
  if (!m) return () => undefined;
  getInitialNotification(m)
    .then(msg => msg?.data && cb(msg.data as PushData))
    .catch(() => undefined);
  return onNotificationOpenedApp(m, msg => msg?.data && cb(msg.data as PushData));
}

/** Calls `cb` when a notification arrives while the app is open (the OS doesn't show it then). */
export function onPushReceived(cb: (data: PushData, title?: string, body?: string) => void): () => void {
  const m = messaging();
  if (!m) return () => undefined;
  return onMessage(m, msg => cb((msg?.data ?? {}) as PushData, msg?.notification?.title, msg?.notification?.body));
}
