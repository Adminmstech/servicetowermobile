/* eslint-env jest */
// Stand-ins for native modules that don't exist under Jest.
jest.mock('react-native-keychain', () => {
  const store = {};
  return {
    ACCESSIBLE: { AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'x' },
    getGenericPassword: async ({ service }) => (store[service] ? { password: store[service] } : false),
    setGenericPassword: async (_u, password, { service }) => {
      store[service] = password;
      return true;
    },
    resetGenericPassword: async ({ service }) => {
      delete store[service];
      return true;
    },
  };
});
jest.mock('react-native-get-random-values', () => ({}));
jest.mock('@react-native-community/geolocation', () => ({ getCurrentPosition: jest.fn() }));
jest.mock('react-native-image-picker', () => ({ launchImageLibrary: jest.fn(async () => ({ assets: [] })) }));
jest.mock('@react-native-community/slider', () => 'Slider');
jest.mock('@react-native-firebase/app', () => ({ getApps: () => [] }));
jest.mock('@react-native-firebase/messaging', () => ({
  AuthorizationStatus: { NOT_DETERMINED: -1, DENIED: 0, AUTHORIZED: 1, PROVISIONAL: 2 },
  getMessaging: jest.fn(),
  getToken: jest.fn(),
  hasPermission: jest.fn(),
  requestPermission: jest.fn(),
  onTokenRefresh: jest.fn(() => () => undefined),
  onMessage: jest.fn(() => () => undefined),
  onNotificationOpenedApp: jest.fn(() => () => undefined),
  getInitialNotification: jest.fn(async () => null),
}));
