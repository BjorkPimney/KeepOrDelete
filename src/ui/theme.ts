/**
 * Design tokens for the dark, minimal look.
 *
 * Every color and size lives here so screens never hard-code values. Changing
 * the accent later means editing one line, not hunting through files.
 * Keep and delete use iOS's own system green and red, so they read the same
 * as the rest of the phone.
 */
export const colors = {
  bg: '#0B0B0D',
  surface: '#161618',
  surfaceRaised: '#1F1F22',
  border: '#2C2C2E',
  text: '#F2F2F7',
  textSecondary: '#A1A1A6',
  textMuted: '#6C6C70',
  keep: '#30D158',
  delete: '#FF453A',
  keepTint: 'rgba(48, 209, 88, 0.16)',
  deleteTint: 'rgba(255, 69, 58, 0.16)',
  overlay: 'rgba(0, 0, 0, 0.45)',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, card: 22, pill: 999 } as const;

export const type = {
  title: { fontSize: 17, fontWeight: '600' as const, color: colors.text },
  body: { fontSize: 15, color: colors.text },
  caption: { fontSize: 13, color: colors.textSecondary },
  stamp: { fontSize: 26, fontWeight: '800' as const, letterSpacing: 2 },
  number: { fontSize: 32, fontWeight: '700' as const, color: colors.text },
} as const;

/** Swipe tuning. Distance is a fraction of screen width. */
export const swipe = {
  /** Past this fraction of the screen width, letting go commits the swipe. */
  commitFraction: 0.28,
  /** A flick faster than this (points/second) commits even if short. */
  commitVelocity: 900,
  /** Degrees of tilt at the commit distance. */
  maxRotate: 12,
  flyOutMs: 220,
} as const;
