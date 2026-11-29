import { Platform, useColorScheme, useWindowDimensions } from 'react-native';

// Colours match the clickable prototype.
const light = {
  bg: '#F3F6FC',
  surface: '#FFFFFF',
  fg: '#121A33',
  muted: '#56607A',
  line: '#D6DEEF',
  brand: '#1F47C9',
  brandInk: '#FFFFFF',
  brandSoft: '#E2E9FD',
  coral: '#FF6B57',
  coralInk: '#3A0F08',
  ok: '#138A4A',
  okSoft: '#DCF4E6',
  warn: '#A35D00',
  warnSoft: '#FDECCC',
  bad: '#C02C2C',
  badSoft: '#FBE0E0',
  plate: '#FFD43B',
  plateInk: '#111111',
};

const dark: typeof light = {
  bg: '#0C1222',
  surface: '#141C31',
  fg: '#E8EDFB',
  muted: '#9AA6C4',
  line: '#2A3554',
  brand: '#6F8FFF',
  brandInk: '#0A1030',
  brandSoft: '#1D2A55',
  coral: '#FF8A7A',
  coralInk: '#2A0A05',
  ok: '#4CD38A',
  okSoft: '#123524',
  warn: '#F2B154',
  warnSoft: '#3A2A0E',
  bad: '#FF7A7A',
  badSoft: '#3D1616',
  plate: '#FFD43B',
  plateInk: '#111111',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

/** True on a big screen, such as a PC or a tablet held sideways. */
export function useIsWide(): boolean {
  const { width } = useWindowDimensions();
  return width >= 900;
}

export const radius = { sm: 8, md: 12, lg: 16 };

export const fonts = {
  display: Platform.select({ web: '"Space Grotesk", "Segoe UI", system-ui, sans-serif', default: undefined }),
  body: Platform.select({ web: 'Inter, "Segoe UI", system-ui, -apple-system, sans-serif', default: undefined }),
};
