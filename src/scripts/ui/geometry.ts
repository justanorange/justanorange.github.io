export const MENUBAR_H = 28;

/** Limit a value to the given interval. The lower bound wins on undersized viewports. */
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** Round a CSS coordinate to a physical pixel on the current display. */
export function snapToDevicePixel(v: number): number {
  const dpr = window.devicePixelRatio || 1;
  return Math.round(v * dpr) / dpr;
}

/** Keep hard shadows at least one physical pixel wide at fractional zoom. */
export function syncDevicePixelVars(): void {
  const dpr = window.devicePixelRatio || 1;
  const root = document.documentElement;
  const snapPos = (px: number) => `${Math.max(1, Math.round(px * dpr)) / dpr}px`;
  root.style.setProperty('--shadow-sm', snapPos(1));
  root.style.setProperty('--shadow', snapPos(2));
  root.style.setProperty('--shadow-lg', snapPos(3));
}
