export type ThemeMode = 'system' | 'light' | 'dark';

export interface RiskTokenSet {
  readonly foreground: string;
  readonly background: string;
  readonly border: string;
}

export interface ColorPalette {
  readonly scheme: 'light' | 'dark';
  readonly bg: string;
  readonly surface: string;
  readonly surfaceSubtle: string;
  readonly text: string;
  readonly secondary: string;
  readonly primary: string;
  readonly onPrimary: string;
  readonly primaryTint: string;
  readonly border: string;
  readonly divider: string;
  readonly focusRing: string;
  readonly bannerBg: string;
  readonly bannerText: string;
  readonly bannerBorder: string;
  readonly dangerText: string;
  readonly dangerBg: string;
  readonly dangerBorder: string;
  readonly overlay: string;
  readonly risk: {
    readonly high: RiskTokenSet;
    readonly suspicious: RiskTokenSet;
    readonly low_observed_risk: RiskTokenSet;
    readonly inconclusive: RiskTokenSet;
  };
}

export const lightPalette: ColorPalette = {
  scheme: 'light',
  bg: '#F6F5F1',
  surface: '#FFFFFF',
  surfaceSubtle: '#ECEAE3',
  text: '#111827',
  secondary: '#4B5563',
  primary: '#164E63',
  onPrimary: '#FFFFFF',
  primaryTint: '#E6F2F5',
  border: '#D6D3C9',
  divider: '#E2DFD7',
  focusRing: '#164E63',
  bannerBg: '#EFF6F8',
  bannerText: '#164E63',
  bannerBorder: '#B9D6DE',
  dangerText: '#991B1B',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FECACA',
  overlay: 'rgba(17, 24, 39, 0.52)',
  risk: {
    high: {
      foreground: '#991B1B',
      background: '#FEF2F2',
      border: '#F8B4B4',
    },
    suspicious: {
      foreground: '#92400E',
      background: '#FFFBEB',
      border: '#FCD34D',
    },
    low_observed_risk: {
      foreground: '#115E59',
      background: '#F0FDFA',
      border: '#5EEAD4',
    },
    inconclusive: {
      foreground: '#334155',
      background: '#F1F5F9',
      border: '#CBD5E1',
    },
  },
};

export const darkPalette: ColorPalette = {
  scheme: 'dark',
  bg: '#0F1A1F',
  surface: '#16262D',
  surfaceSubtle: '#1D313A',
  text: '#E7EDEF',
  secondary: '#A7B4BA',
  primary: '#67C1D6',
  onPrimary: '#08242E',
  primaryTint: '#14333D',
  border: '#2B424C',
  divider: '#22363F',
  focusRing: '#67C1D6',
  bannerBg: '#132A33',
  bannerText: '#9BD9E8',
  bannerBorder: '#285260',
  dangerText: '#FCA5A5',
  dangerBg: '#3B181C',
  dangerBorder: '#7F2931',
  overlay: 'rgba(5, 11, 14, 0.72)',
  risk: {
    high: {
      foreground: '#FCA5A5',
      background: '#3B181C',
      border: '#7F2931',
    },
    suspicious: {
      foreground: '#FCD34D',
      background: '#33270D',
      border: '#785818',
    },
    low_observed_risk: {
      foreground: '#5EEAD4',
      background: '#112E32',
      border: '#1D5E63',
    },
    inconclusive: {
      foreground: '#CBD5E1',
      background: '#213038',
      border: '#475569',
    },
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  pill: 999,
} as const;

export const typography = {
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '500' as const },
  bodySm: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
  body: { fontSize: 16, lineHeight: 23, fontWeight: '400' as const },
  bodyMedium: { fontSize: 16, lineHeight: 23, fontWeight: '600' as const },
  title: { fontSize: 20, lineHeight: 27, fontWeight: '700' as const },
  heading: { fontSize: 24, lineHeight: 31, fontWeight: '700' as const },
} as const;

export const layout = {
  minTouchTarget: 48,
  maxContentWidth: 640,
} as const;
