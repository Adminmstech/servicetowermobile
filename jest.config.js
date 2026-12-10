module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['./jest.setup.js'],
  // The backend repo lives in ./trademate-backend with its own tests.
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/trademate-backend/'],
  modulePathIgnorePatterns: ['<rootDir>/trademate-backend/'],
  // These packages ship untranspiled ESM.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-.*)/)',
  ],
};
