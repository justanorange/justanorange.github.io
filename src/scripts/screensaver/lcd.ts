import type { BitFB } from './framebuffer';
import type { SaverPalette } from './palettes';
import { hexToRgb, luma } from '../ui/colors';

export const LCD_PITCH = 12;
const GAP = 1.2;
const CELL = LCD_PITCH - GAP;

/** Horizontal extent of the visible area in framebuffer coordinates. */
export type Wave = { left: number; width: number; progress: number; exiting: boolean };

function waveSize(wave: Wave, x: number): number {
  const delay = Math.max(0, Math.min(1, (x - wave.left) / wave.width));
  const t = Math.max(0, Math.min(1, (wave.progress - delay * 0.64) / 0.36));
  const size = Math.round(255 * t * t * (3 - 2 * t));
  return wave.exiting ? 255 - size : size;
}

/** Reuse the cell layer and its response history for one screen saver session. */
export class FastLcdBlitter {
  private layer: CanvasRenderingContext2D;
  private sizes: Uint8Array;
  private opacity: Uint8Array;
  private waveX: Float32Array;
  private palette: SaverPalette | null = null;
  private inverted = false;

  constructor(w: number, h: number) {
    const canvas = document.createElement('canvas');
    canvas.width = w * LCD_PITCH;
    canvas.height = h * LCD_PITCH;
    const layer = canvas.getContext('2d');
    if (!layer) throw new Error('2d layer context unavailable');
    this.layer = layer;
    this.sizes = new Uint8Array(w * h);
    this.opacity = new Uint8Array(w * h);
    this.waveX = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      // A bowed front on the tilted LCD plane.
      const bend = 0.0025 * (y - h / 2) ** 2;
      for (let x = 0; x < w; x++) {
        this.waveX[y * w + x] = x + bend;
      }
    }
  }

  blit(fb: BitFB, target: CanvasRenderingContext2D, pal: SaverPalette, wave?: Wave, dt = 0): void {
    const { w, h, data } = fb;
    const layer = this.layer;
    const repaint = pal !== this.palette;
    if (repaint) {
      this.palette = pal;
      // Custom colours can both fall on the same side of mid-grey.
      this.inverted = luma(hexToRgb(pal.bg)) < luma(hexToRgb(pal.ink));
      layer.fillStyle = this.inverted ? pal.bg : pal.ink;
    }
    const inverted = this.inverted;

    // Bound the redraw to cells that actually changed. Most frames only move
    // the stage in CSS, and a blinking caret should never blur the whole LCD.
    let left = w, top = h, right = 0, bottom = 0;
    // Only the physical dark cells move. On an inverted LCD those are
    // the zero bits, while the bright lettering is bare reflector.
    const litBit = inverted ? 0 : 1;
    // LCD response affects darkness only. A wave, palette switch or still
    // frame sets the cells directly so no afterimage crosses a transition.
    const soften = dt > 0 && !wave && !repaint;
    const rise = soften ? Math.exp(-dt / 0.012) : 0;
    const decay = soften ? Math.exp(-dt / 0.045) : 0;
    for (let i = 0; i < data.length; i++) {
      const lit = data[i] === litBit;
      const previous = this.opacity[i];
      const opacity = lit ? 255 - Math.floor((255 - previous) * rise) : Math.floor(previous * decay);
      const size = !opacity ? 0 : wave ? waveSize(wave, this.waveX[i]) : 255;
      if (!repaint && size === this.sizes[i] && opacity === previous) continue;
      this.opacity[i] = opacity;
      this.sizes[i] = size;
      const x = i % w;
      const y = Math.floor(i / w);
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + 1);
      bottom = Math.max(bottom, y + 1);
    }
    if (right <= left) return;

    const x0 = left * LCD_PITCH, y0 = top * LCD_PITCH;
    const width = (right - left) * LCD_PITCH, height = (bottom - top) * LCD_PITCH;
    layer.clearRect(x0, y0, width, height);
    let alpha = 255;
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        const i = y * w + x;
        const size = this.sizes[i];
        if (!size) continue;
        if (alpha !== this.opacity[i]) {
          alpha = this.opacity[i];
          layer.globalAlpha = alpha / 255;
        }
        const edge = CELL * size / 255;
        const inset = (LCD_PITCH + GAP - edge) / 2;
        layer.fillRect(x * LCD_PITCH + inset, y * LCD_PITCH + inset, edge, edge);
      }
    }
    layer.globalAlpha = 1;

    // Include both the changed shadows and their unchanged neighbours.
    const pad = 24;
    target.save();
    target.beginPath();
    target.rect(x0 - pad, y0 - pad, width + 2 * pad, height + 2 * pad);
    target.clip();
    target.fillStyle = inverted ? pal.ink : pal.bg;
    target.fillRect(0, 0, layer.canvas.width, layer.canvas.height);
    target.shadowColor = inverted ? 'rgba(0, 0, 0, 0.48)' : 'rgba(0, 0, 0, 0.34)';
    target.shadowBlur = 7;
    target.shadowOffsetX = 4.8;
    target.shadowOffsetY = 3.6;
    const sx = Math.max(0, x0 - 2 * pad);
    const sy = Math.max(0, y0 - 2 * pad);
    const sx1 = Math.min(layer.canvas.width, x0 + width + 2 * pad);
    const sy1 = Math.min(layer.canvas.height, y0 + height + 2 * pad);
    const sw = sx1 - sx;
    const sh = sy1 - sy;
    if (sw > 0 && sh > 0) {
      target.drawImage(layer.canvas, sx, sy, sw, sh, sx, sy, sw, sh);
    }
    target.restore();
  }
}
