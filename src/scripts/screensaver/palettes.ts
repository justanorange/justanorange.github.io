export type SaverPalette = { label: string; bg: string; ink: string };

export const LIGHT_PALETTES: SaverPalette[] = [
  { label: 'Classic LCD', bg: '#8a8a8a', ink: '#262627' },
  { label: 'Paper', bg: '#e4dfd2', ink: '#262627' },
  { label: 'Bondi', bg: '#bfd8e6', ink: '#1c3d5a' },
  { label: 'Solarized', bg: '#eae3ce', ink: '#43575e' },
  { label: 'Game Boy', bg: '#9bbc0f', ink: '#0f380f' },
];

const DARK_PALETTES: SaverPalette[] = [
  { label: 'Midnight', bg: '#222225', ink: '#d6d6d8' },
  { label: 'Amber', bg: '#241506', ink: '#ffb000' },
  { label: 'Forest', bg: '#132319', ink: '#9be15d' },
  { label: 'CRT Blue', bg: '#141e2b', ink: '#8fc7f0' },
];

export const ALL_PALETTES: SaverPalette[] = [...LIGHT_PALETTES, ...DARK_PALETTES];

export type ThemeSnapshot = {
  label: string;
  bg: string;
  ink: string;
  isDark: boolean;
};

/** Start with the desktop snapshot, then use distinct colors from its light or dark family. */
export function buildThemePalettes(theme: ThemeSnapshot): SaverPalette[] {
  const family = theme.isDark ? DARK_PALETTES : LIGHT_PALETTES;
  const current: SaverPalette = { label: theme.label, bg: theme.bg, ink: theme.ink };
  const rest = family.filter(
    (p) => p.bg.toLowerCase() !== theme.bg.toLowerCase() || p.ink.toLowerCase() !== theme.ink.toLowerCase(),
  );
  return [current, ...rest];
}
