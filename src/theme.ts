import { ViewStyle } from 'react-native';

export const C = {
  blue: '#0A4D8C',
  orange: '#F58A1F',
  orangeTint: '#FFE9D3',
  orangeBorder: '#F8C796',
  orangeDeep: '#B35F0C',
  orangeText: '#7A3E06',
  orangeInk: '#5C2F05',
  onOrange: '#1A1206',
  blueTint: '#E3EEF9',
  blueSoft: 'rgba(10,77,140,0.08)',
  blueSoft2: 'rgba(10,77,140,0.15)',
  canvas: '#F4F7FB',
  muted: '#4E5D6E',
  ink: '#0E1B2A',
  line: '#D3DEEA',
  /** Outer border for cards, tiles and bars – visible on the light canvas. */
  border: 'rgba(10,77,140,0.14)',
  borderStrong: 'rgba(10,77,140,0.24)',
  divider: 'rgba(10,77,140,0.10)',
  blueDeep: '#083E72',
  placeholder: '#6B7A74',
  white: '#FFFFFF',
  green: '#22A06B',
};

export type Weight = 400 | 500 | 600 | 700 | 800;

export const F: Record<Weight, string> = {
  400: 'PlusJakartaSans-Regular',
  500: 'PlusJakartaSans-Medium',
  600: 'PlusJakartaSans-SemiBold',
  700: 'PlusJakartaSans-Bold',
  800: 'PlusJakartaSans-ExtraBold',
};

/**
 * Frosted-glass card used throughout the design: a soft blue outer border so the
 * edge reads on the light canvas, a white inner highlight, and a gentle drop shadow.
 */
export const glass: ViewStyle = {
  backgroundColor: 'rgba(255,255,255,0.72)',
  borderWidth: 1,
  borderColor: 'rgba(10,77,140,0.14)',
  boxShadow: '0 10px 28px rgba(14,27,42,0.08), inset 0 1px 0 rgba(255,255,255,0.95)',
};

/** Selected blue tile / card. */
export const selectedBlue: ViewStyle = {
  backgroundColor: '#0A4D8C',
  borderWidth: 1,
  borderColor: '#083E72',
  boxShadow: '0 10px 22px rgba(10,77,140,0.30), inset 0 1px 0 rgba(255,255,255,0.18)',
};

/** Solid blue hero card (job summary banners). */
export const heroBlue: ViewStyle = {
  backgroundColor: '#0A4D8C',
  borderWidth: 1,
  borderColor: '#083E72',
  boxShadow: '0 14px 30px rgba(10,77,140,0.30), inset 0 1px 0 rgba(255,255,255,0.16)',
};

export const blueShadow: ViewStyle = {
  borderWidth: 1,
  borderColor: '#083E72',
  boxShadow: '0 10px 24px rgba(10,77,140,0.30), inset 0 1px 0 rgba(255,255,255,0.18)',
};
export const orangeShadow: ViewStyle = {
  borderWidth: 1,
  borderColor: '#D9740F',
  boxShadow: '0 10px 24px rgba(245,138,31,0.40), inset 0 1px 0 rgba(255,255,255,0.35)',
};
