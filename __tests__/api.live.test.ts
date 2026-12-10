/**
 * Live smoke test of the networking layer against staging. Read-only, except for the session it signs in.
 * Skipped unless credentials are given:
 *
 *   TM_EMAIL=... TM_PASSWORD=... npx jest __tests__/api.live.test.ts
 *
 * Use a demo account from the API brief. Never commit credentials.
 */
/* eslint-env jest */
declare const process: { env: Record<string, string | undefined> };

// In-memory stand-in for the Keychain.
const store: Record<string, string> = {};
jest.mock('react-native-keychain', () => ({
  ACCESSIBLE: { AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'x' },
  getGenericPassword: async ({ service }: { service: string }) => (store[service] ? { password: store[service] } : false),
  setGenericPassword: async (_u: string, password: string, { service }: { service: string }) => {
    store[service] = password;
    return true;
  },
  resetGenericPassword: async ({ service }: { service: string }) => {
    delete store[service];
    return true;
  },
}));
jest.mock('react-native-get-random-values', () => ({}));

const EMAIL = process.env.TM_EMAIL;
const PASSWORD = process.env.TM_PASSWORD;
const live = EMAIL && PASSWORD ? describe : describe.skip;

live('staging API (live)', () => {
  jest.setTimeout(60000);
  it('runs the main read paths with the real envelope, refresh and pagination', async () => {
    const { authApi, appApi, homeApi, tasksApi, offersApi, meApi } = require('../src/api/services');
    const { session, refreshSession, ApiError } = require('../src/api/client');
    const { secureStore } = require('../src/api/secureStore');

    const cfg = await appApi.config();
    expect(cfg.data.features).toBeDefined();
    expect(cfg.data.categories.length).toBeGreaterThan(0);

    const auth = await authApi.login(EMAIL, PASSWORD);
    expect(auth.data.user.displayName).toBeTruthy();
    await session.save(auth.data);

    // Refresh rotates the token and the new one is stored.
    const before = await secureStore.getRefreshToken();
    expect(await refreshSession()).toBe(true);
    const after = await secureStore.getRefreshToken();
    expect(after).toBeTruthy();
    expect(after).not.toBe(before);

    const me = await meApi.get();
    expect(['poster', 'tasker']).toContain(me.data.activeRole);

    if (me.data.activeRole === 'poster') {
      const home = await homeApi.get();
      expect(Array.isArray(home.data.categories)).toBe(true);
    }

    const mine = await tasksApi.mine('active', me.data.activeRole, null);
    expect(Array.isArray(mine.data)).toBe(true);
    expect(mine.meta.pagination).toBeDefined();
    expect(mine.meta.counts).toBeDefined();
    for (const t of mine.data) {
      if (t.budget) expect(typeof t.budget.label).toBe('string');
      if (t.booking?.price) expect(typeof t.booking.price.label).toBe('string');
    }

    const withQuotes = mine.data.find((t: any) => (t.offersCount ?? 0) > 0);
    if (withQuotes && me.data.activeRole === 'poster') {
      const offers = await tasksApi.offers(withQuotes.id, 'price');
      expect(offers.data.task.id).toBe(withQuotes.id);
      const o = await offersApi.get(offers.data.offers[0].id);
      expect(Array.isArray(o.data.items)).toBe(true);
      expect(typeof o.data.total.label).toBe('string');
    }

    // Errors come back as typed ApiErrors with field details.
    const bad = await tasksApi.get('000000000000000000000000').catch((e: unknown) => e);
    expect(bad).toBeInstanceOf(ApiError);

    // Device registration (no FCM token from Jest, so push stays off).
    const dev = await appApi.registerDevice();
    expect(dev.data.pushEnabled).toBe(false);

    // Upload links (photos on: features.uploads).
    if (cfg.data.features?.uploads) {
      const ticket = await tasksApi.photoUploadUrl('image/jpeg');
      expect(ticket.data.url).toMatch(/^https:\/\//);
      expect(typeof ticket.data.fields.token).toBe('string');
      expect(ticket.data.key).toMatch(/^tmp\//);
    }

    await authApi.logout();
    await session.clear();
  });
});
