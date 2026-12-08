import { Platform } from 'react-native';

/** Staging. Swap per build flavour when production exists. */
export const BASE_URL = 'https://servicetower.net/api/v1';

/** Must match versionName in android/app/build.gradle (and the iOS bundle version). Semver. */
export const APP_VERSION = '1.0.0';

export const PLATFORM: 'ios' | 'android' = Platform.OS === 'ios' ? 'ios' : 'android';

export const LOCALE = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale || 'en-AU';
  } catch {
    return 'en-AU';
  }
})();
