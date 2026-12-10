const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  resolver: {
    // The backend repo is checked out inside this folder; keep it out of the app bundle.
    blockList: [/[\\/]trademate-backend[\\/].*/],
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
