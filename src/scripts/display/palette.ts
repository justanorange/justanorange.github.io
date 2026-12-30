import { DEFAULT_PALETTE, PALETTE_PRESETS, type PalettePreset } from '../../data/palettes';
import type { ColorRole } from '../color-picker';
import { darkenHex, isDarkHex, isHex } from '../ui/colors';

type PaletteState = { id: string; desktop: string; surface: string; ink: string };

const STORAGE_KEY = 'macintosh-system-palette';

const darkMedia = window.matchMedia('(prefers-color-scheme: dark)');
const MIDNIGHT_PALETTE = PALETTE_PRESETS.find((p) => p.id === 'midnight') ?? DEFAULT_PALETTE;

let followSystemTheme = false;
export let palette: PaletteState = loadInitialPalette();
let lastLightPalette: PaletteState = isDarkHex(palette.surface) ? { ...DEFAULT_PALETTE } : { ...palette };

function loadInitialPalette(): PaletteState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      followSystemTheme = false;
      return { ...DEFAULT_PALETTE };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PALETTE };
    if ('mode' in parsed && parsed.mode === 'auto') {
      followSystemTheme = true;
      return darkMedia.matches ? { ...MIDNIGHT_PALETTE } : { ...DEFAULT_PALETTE };
    }
    if ('surface' in parsed && 'ink' in parsed && isHex(parsed.surface) && isHex(parsed.ink)) {
      followSystemTheme = false;
      const id = 'id' in parsed && typeof parsed.id === 'string' ? parsed.id : 'custom';
      const preset = PALETTE_PRESETS.find((p) => p.id === id);
      if (
        preset &&
        preset.surface.toLowerCase() === parsed.surface.toLowerCase() &&
        preset.ink.toLowerCase() === parsed.ink.toLowerCase()
      ) {
        return { ...preset };
      }
      const desktop = 'desktop' in parsed && isHex(parsed.desktop) ? parsed.desktop : darkenHex(parsed.surface);
      return { id: 'custom', desktop, surface: parsed.surface, ink: parsed.ink };
    }
  } catch { /* Invalid or disabled storage leaves the desktop usable. */ }
  followSystemTheme = false;
  return { ...DEFAULT_PALETTE };
}

function savePalette(p: PaletteState, autoMode = false): void {
  try {
    if (autoMode) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: 'auto' }));
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    }
  } catch { /* Invalid or disabled storage leaves the desktop usable. */ }
}

let palettePersistTimer: number | null = null;
let syncPanel: () => void;
let redrawPortraits: () => void;

/** Apply saved colors and connect panel and portrait refresh callbacks. */
export function initializePalette(sync: () => void, redraw: () => void): void {
  syncPanel = sync;
  redrawPortraits = redraw;
  applyPalette(palette, followSystemTheme);
  darkMedia.addEventListener?.('change', (e) => {
    if (!followSystemTheme) return;
    const next = e.matches ? MIDNIGHT_PALETTE : lastLightPalette;
    applyPalette(next, true);
  });
}

/** Returning to light mode restores the last light colors used in this session. */
export function selectAppearance(mode: 'light' | 'dark'): void {
  if (mode === 'light') applyPalette(lastLightPalette);
  else applyPalette(MIDNIGHT_PALETTE, darkMedia.matches);
}

/** Follow system changes when Midnight is selected on an already dark system. */
export function selectPreset(preset: PalettePreset): void {
  applyPalette(preset, preset.id === 'midnight' && darkMedia.matches);
}

/** Update CSS immediately and defer storage and portrait work until dragging pauses. */
export function setCustomColor(role: ColorRole, hex: string): void {
  const surface = role === 'surface' ? hex : palette.surface;
  const ink = role === 'ink' ? hex : palette.ink;
  applyPalette({ id: 'custom', desktop: darkenHex(surface), surface, ink }, false, true);
}

function applyPalette(p: PaletteState, autoMode = false, deferHeavy = false): void {
  followSystemTheme = autoMode;
  palette = { ...p };
  if (!isDarkHex(palette.surface)) lastLightPalette = { ...palette };
  const root = document.documentElement;
  root.style.setProperty('--desktop', palette.desktop);
  root.style.setProperty('--theme-surface', palette.surface);
  root.style.setProperty('--theme-ink', palette.ink);
  root.style.setProperty('--surface', palette.surface);
  root.style.setProperty('--ink', palette.ink);
  syncPanel();

  if (palettePersistTimer !== null) {
    window.clearTimeout(palettePersistTimer);
    palettePersistTimer = null;
  }
  if (deferHeavy) {
    palettePersistTimer = window.setTimeout(() => {
      palettePersistTimer = null;
      savePalette(palette, followSystemTheme);
      redrawPortraits();
    }, 120);
    return;
  }
  savePalette(palette, autoMode);
  redrawPortraits();
}
