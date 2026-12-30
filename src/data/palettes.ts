export type PalettePreset = {
  id: string;
  label: string;
  desktop: string;
  surface: string;
  ink: string;
};

export const PALETTE_PRESETS: PalettePreset[] = [
  { id: 'paper', label: 'Paper', desktop: '#d6d1c4', surface: '#ebe7dc', ink: '#262627' },
  { id: 'classic', label: 'Platinum', desktop: '#c6c6c8', surface: '#eeeeee', ink: '#1d1d1f' },
  { id: 'ice', label: 'Bondi', desktop: '#bdd5e3', surface: '#eaf4f9', ink: '#1a3852' },
  { id: 'solarized', label: 'Solarized', desktop: '#eae3ce', surface: '#fdf6e3', ink: '#43575e' },
  { id: 'midnight', label: 'Midnight', desktop: '#1d1d1f', surface: '#2a2a2d', ink: '#e4e4e6' },
  { id: 'amber', label: 'Amber', desktop: '#1c1106', surface: '#291908', ink: '#ffb000' },
  { id: 'forest', label: 'Forest', desktop: '#0f1c14', surface: '#16291e', ink: '#9be15d' },
  { id: 'gameboy', label: 'Game Boy', desktop: '#8bac0f', surface: '#9bbc0f', ink: '#0f380f' },
];

export const DEFAULT_PALETTE: PalettePreset = PALETTE_PRESETS[0];
