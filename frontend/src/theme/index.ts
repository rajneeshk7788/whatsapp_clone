export const colors = {
  background: '#0a0014',
  backgroundSecondary: '#12001f',
  surface: 'rgba(168, 85, 247, 0.08)',
  surfaceBorder: 'rgba(168, 85, 247, 0.25)',
  primary: '#a855f7',
  primaryLight: '#c084fc',
  primaryDark: '#7c3aed',
  accent: '#e879f9',
  neonPink: '#f472b6',
  text: '#f8fafc',
  textMuted: '#94a3b8',
  textDim: '#64748b',
  success: '#22c55e',
  warning: '#f59e0b',
  error: '#ef4444',
  online: '#22c55e',
  offline: '#64748b',
  gold: '#fbbf24',
  glass: 'rgba(255, 255, 255, 0.06)',
  glassBorder: 'rgba(255, 255, 255, 0.12)',
};

export const gradients = {
  primary: ['#7c3aed', '#a855f7', '#e879f9'] as const,
  dark: ['#0a0014', '#1a0030', '#0a0014'] as const,
  card: ['rgba(124, 58, 237, 0.2)', 'rgba(168, 85, 247, 0.05)'] as const,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  xl: 28,
  full: 9999,
};

export const typography = {
  h1: { fontSize: 32, fontWeight: '800' as const, color: colors.text },
  h2: { fontSize: 24, fontWeight: '700' as const, color: colors.text },
  h3: { fontSize: 18, fontWeight: '600' as const, color: colors.text },
  body: { fontSize: 16, fontWeight: '400' as const, color: colors.text },
  caption: { fontSize: 13, fontWeight: '400' as const, color: colors.textMuted },
  small: { fontSize: 11, fontWeight: '500' as const, color: colors.textDim },
};

export const shadows = {
  glow: {
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
};
