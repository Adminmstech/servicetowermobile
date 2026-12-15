import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { C } from '../theme';

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

export const ICONS = {
  wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.6-.6-.6-2.6z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  receipt: 'M7 3h10v18l-2.5-1.5L12 21l-2.5-1.5L7 21V3zM9.5 8h5M9.5 12h5M9.5 16h3',
  download: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  back: 'M15 5l-7 7 7 7',
  chevron: 'M9 6l6 6-6 6',
  doubleChevron: 'M6 6l6 6-6 6M12 6l6 6-6 6',
  pin: 'M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0',
  search: `${circle(11, 11, 7)}M20 20l-4-4`,
  filters: `M4 7h10M18 7h2M4 17h4M12 17h8${circle(16, 7, 2)}${circle(10, 17, 2)}`,
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  home: 'M3 11l9-7 9 7M5 10v10h14V10',
  jobs: 'M8 4h8v3H8zM6 6H4v15h16V6h-2M8 12h8M8 16h5',
  chat: 'M4 5h16v11H9l-5 4z',
  profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 7v5l3 2',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  send: 'M4 12l16-8-6 16-2-7z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  // trades
  plumbing: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  electrical: 'M13 2 4 14h7l-1 8 9-12h-7z',
  renovation: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6',
  carpentry: 'M3 21l9-9M11 8l5-5 5 5-5 5zM14 6l4 4',
  painting: 'M4 4h13v5H4zM17 6.5h3V12h-8v3M11 15h2v6h-2z',
  roofing: 'M2 13 12 5l10 8M5 11v9h14v-9',
  tiling: 'M4 4h16v16H4zM12 4v16M4 12h16',
  aircon: 'M3 5h18v8H3zM6 9h12M8 17v4M12 17v4M16 17v4',
  air_conditioning: 'M3 5h18v8H3zM6 9h12M8 17v4M12 17v4M16 17v4',
  handyman: 'M12 3l8 8-3 3-8-8zM9 9l-6 6 3 3 6-6',
  cleaning: 'M9 3h5v4H9zM8 7h7l2 4v10H6V11zM17 4h3M17 7l3-1',
  gardening: 'M12 21v-9M12 12C12 7 8 4 3 4c0 5 4 8 9 8zM12 15c0-4 3-7 8-7 0 4-3 7-8 7z',
  removals: 'M2 6h12v10H2zM14 10h4l3 3v3h-7zM6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  assembly: 'M6 10V4h12v6M4 10h16v4H4zM6 14v6M18 14v6',
  fencing: 'M5 21V7l2-3 2 3v14M15 21V7l2-3 2 3v14M3 11h18M3 17h18',
  locksmith: 'M8 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 11h9M18 11v3M21 11v2',
  pest_control: 'M9 8a3 3 0 0 1 6 0M8 9h8v6a4 4 0 0 1-8 0zM12 9v10M4 12h4M16 12h4M5 7l3 2M19 7l-3 2M5 18l3-2M19 18l-3-2',
  plastering: 'M3 16h12l4-4H7zM15 12V5M13 5h4',
  // times of day
  morning: 'M4 17h16M7 13a5 5 0 0 1 10 0M12 4v3M5 8l1.5 1.5M19 8l-1.5 1.5',
  midday: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 2v2M12 20v2M4 12H2M22 12h-2',
  arvo: 'M4 18h16M8 14a4 4 0 0 1 8 0M17 7l-1.5 1.5',
  evening: 'M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z',
};

export type IconName = keyof typeof ICONS;

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  filled?: boolean;
};

export function Icon({ name, size = 20, color = C.ink, strokeWidth = 2, filled }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={ICONS[name]}
        fill={filled ? color : 'none'}
        stroke={filled ? 'none' : color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
