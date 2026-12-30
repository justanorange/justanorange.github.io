import { clamp } from './geometry';

export type HSV = { h: number; s: number; v: number };

/** Decode 8-bit channels, falling back to black on invalid input. */
export function hexToRgb(hex: string): [number, number, number] {
  const safe = normalizeHexInput(hex) ?? '#000000';
  const h = safe.slice(1);
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** Round and clamp each channel before serializing a CSS color. */
export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Return hue in degrees and saturation and value in the range 0–1. */
export function rgbToHsv(r: number, g: number, b: number): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

/** Convert a wheel angle and normalized saturation and value to 8-bit channels. */
export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

/** Accept three or six hex digits with an optional #. Incomplete edits return null. */
export function normalizeHexInput(raw: string): string | null {
  const clean = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toLowerCase()}`;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const [a, b, c] = clean.toLowerCase();
    return `#${a}${a}${b}${b}${c}${c}`;
  }
  return null;
}

/** Persisted colors require the full #rrggbb form even though the picker accepts shorthand. */
export function isHex(v: unknown): v is string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
}

/** Estimate perceived brightness on the portrait sampler’s 0–255 scale. */
export function luma([r, g, b]: [number, number, number]): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** Choose the appearance family of custom palettes by surface brightness. */
export function isDarkHex(hex: string): boolean {
  return luma(hexToRgb(hex)) < 128;
}

/** Derive a desktop tint from the custom surface color. */
export function darkenHex(hex: string, amount = 0.08): string {
  const [r, g, b] = hexToRgb(hex);
  const scale = 1 - amount;
  return rgbToHex(r * scale, g * scale, b * scale);
}
