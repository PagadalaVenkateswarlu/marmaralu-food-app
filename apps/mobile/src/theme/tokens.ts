export const colors = {
  primary: '#176b45',
  primaryStrong: '#105334',
  accent: '#f3c84b',
  background: '#f7f8f2',
  surface: '#ffffff',
  text: '#1d2923',
  muted: '#59665f',
  border: '#dce4dc',
  danger: '#9c2c25',
  warning: '#765300',
  focus: '#164ea6',
  successSurface: '#e7f3eb',
  warningSurface: '#fff5d5',
  dangerSurface: '#fff0ee',
  neutralSurface: '#edf0ed',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const typography = {
  small: 14,
  body: 16,
  subheading: 20,
  heading: 28,
  display: 36,
} as const;

export const radii = {
  small: 8,
  medium: 14,
  large: 20,
  pill: 999,
} as const;

export const touchTarget = 48;

export const shadows = {
  card: {
    shadowColor: '#13241b',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 2,
  },
} as const;
