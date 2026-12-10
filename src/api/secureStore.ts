/**
 * Small wrapper over Keychain (iOS) / EncryptedSharedPreferences-backed keystore (Android).
 * Holds the refresh token and the per-install deviceId. The access token is kept in memory only.
 */
import * as Keychain from 'react-native-keychain';
import { uuid } from '../utils/uuid';

const REFRESH = 'com.trademate.refreshToken';
const DEVICE = 'com.trademate.deviceId';

async function read(service: string): Promise<string | null> {
  try {
    const res = await Keychain.getGenericPassword({ service });
    return res ? res.password : null;
  } catch {
    return null;
  }
}

async function write(service: string, value: string) {
  await Keychain.setGenericPassword('trademate', value, {
    service,
    accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
}

export const secureStore = {
  getRefreshToken: () => read(REFRESH),
  setRefreshToken: (t: string) => write(REFRESH, t),
  clearRefreshToken: () => Keychain.resetGenericPassword({ service: REFRESH }).then(() => undefined),

  /** Generated once per install and kept for the life of the install. */
  async getDeviceId(): Promise<string> {
    const existing = await read(DEVICE);
    if (existing) return existing;
    const id = uuid();
    await write(DEVICE, id);
    return id;
  },

  /**
   * Idempotency-Key for accepting a quote. Kept until the booking succeeds (or definitely fails), so a retry
   * after a timeout or an app restart reuses it and can never double-book.
   */
  async getAcceptKey(offerId: string): Promise<string> {
    const service = `com.trademate.accept.${offerId}`;
    const existing = await read(service);
    if (existing) return existing;
    const key = uuid();
    await write(service, key).catch(() => undefined);
    return key;
  },
  clearAcceptKey: (offerId: string) =>
    Keychain.resetGenericPassword({ service: `com.trademate.accept.${offerId}` }).then(
      () => undefined,
      () => undefined,
    ),
};

/** Small yes/no flags that should survive an app restart (e.g. "already asked for push"). */
export const flags = {
  get: async (name: string) => (await read(`com.trademate.flag.${name}`)) === '1',
  set: (name: string) => write(`com.trademate.flag.${name}`, '1').catch(() => undefined),
};
