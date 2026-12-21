/**
 * UnarAi Brand & Surface Palette (matched to tailwind.config.js)
 */
export const colors = {
  // Brand
  violet: '#6C2BFF',
  violetDeep: '#5218E5',
  violetLight: '#F5F2FF',
  lavender: '#A855F7',

  // Neutrals
  obsidian: '#0B0719',
  surface: '#FAFAFB',
  card: '#FFFFFF',
  mutedBg: '#F4F4F6',
  border: '#E4E4E7',
  textPrimary: '#0B0719',
  textSecondary: '#52525B',
  textMuted: '#71717A',

  // Semantic
  emerald: '#10B981',
  emeraldBg: '#ECFDF5',
  amber: '#F59E0B',
  amberBg: '#FFFBEB',
  danger: '#DC2626',
  dangerBg: '#FEF2F2',
  white: '#FFFFFF',
} as const;

export type ThemePalette = Record<keyof typeof colors, string>;
