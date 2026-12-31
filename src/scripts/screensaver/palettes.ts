import { PALETTE_PRESETS } from '../../data/palettes';

export type SaverPalette = { label: string; bg: string; ink: string };

export const ALL_PALETTES: SaverPalette[] = [
  { label: 'Classic LCD', bg: '#8a8a8a', ink: '#262627' },
  ...PALETTE_PRESETS.map(({ label, desktop, ink }) => ({ label, bg: desktop, ink })),
];
