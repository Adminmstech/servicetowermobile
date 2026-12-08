module.exports = {
  root: true,
  extends: '@react-native',
  rules: {
    // Screens mirror the design's inline styles 1:1, so this rule is just noise here.
    'react-native/no-inline-styles': 'off',
  },
};
