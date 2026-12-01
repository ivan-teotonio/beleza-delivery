import type { TextStyle } from 'react-native';

export const colors = {
  primary: '#C96F56',
  primaryDark: '#8F3F32',
  primarySoft: '#FCEAE4',
  primaryBorder: '#E6B7A8',
  secondary: '#8F9E82',
  secondaryDark: '#5D6E5C',
  secondarySoft: '#E9F1E6',
  secondaryBorder: '#A8BFA1',
  bg: '#F7F3EF',
  surface: '#FFFFFF',
  surfaceAlt: '#FAF3EF',
  text: '#4E342E',
  textMuted: '#7A6A60',
  textOnPrimary: '#FFFFFF',
  border: '#E6DCD7',
  borderStrong: '#A8BFA1',
  success: '#166534',
  successBg: '#DCFCE7',
  successBorder: '#86EFAC',
  danger: '#9F1239',
  dangerBg: '#FFE4E6',
  dangerBorder: '#FDA4AF',
  warning: '#92400E',
  warningBg: '#FEF3C7',
  warningBorder: '#FCD34D',
  info: '#1E3A8A',
  infoBg: '#DBEAFE',
  infoBorder: '#93C5FD',
  overlay: 'rgba(22, 13, 18, 0.55)',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export type TypographyVariant =
  | 'display'
  | 'title'
  | 'subtitle'
  | 'body'
  | 'bodyStrong'
  | 'label'
  | 'caption'
  | 'button';

export const typography: Record<TypographyVariant, TextStyle> = {
  display: { fontFamily: 'serif', fontSize: 30, lineHeight: 38, fontWeight: '800', color: colors.text },
  title: { fontFamily: 'serif', fontSize: 24, lineHeight: 32, fontWeight: '800', color: colors.text },
  subtitle: { fontFamily: 'serif', fontSize: 19, lineHeight: 26, fontWeight: '700', color: colors.text },
  body: { fontFamily: 'sans-serif', fontSize: 16, lineHeight: 26, fontWeight: '400', color: colors.text },
  bodyStrong: { fontFamily: 'sans-serif', fontSize: 16, lineHeight: 24, fontWeight: '700', color: colors.text },
  label: { fontFamily: 'sans-serif', fontSize: 15, lineHeight: 21, fontWeight: '700', color: colors.textMuted },
  caption: { fontFamily: 'sans-serif', fontSize: 14, lineHeight: 20, fontWeight: '400', color: colors.textMuted },
  button: { fontFamily: 'sans-serif', fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.textOnPrimary },
};

export const shadow = {
  card: {
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 4,
  },
  floating: {
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 8,
  },
} as const;

export const minTouchTarget = 48;
