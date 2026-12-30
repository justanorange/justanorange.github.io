import { BitFB } from './framebuffer';
import type { SaverPalette } from './palettes';
import { hexToRgb, luma } from '../ui/colors';

export const LCD_PITCH = 12; // ultra-macro 12px pitch with a 1.2px substrate gap

/** Reuse two layers per saver session. Only dark cells receive gaps and shadows. */
export class FastLcdBlitter {
  private tiny: HTMLCanvasElement;
  private tinyCtx: CanvasRenderingContext2D;
  private cellData: ImageData;
  private layer: HTMLCanvasElement;
  private layerCtx: CanvasRenderingContext2D;
  private gapPattern: CanvasPattern | null = null;

  constructor(w: number, h: number) {
    this.tiny = document.createElement('canvas');
    this.tiny.width = w;
    this.tiny.height = h;
    const ctx = this.tiny.getContext('2d');
    if (!ctx) throw new Error('2d context unavailable');
    this.tinyCtx = ctx;
    this.cellData = ctx.createImageData(w, h);

    this.layer = document.createElement('canvas');
    this.layer.width = w * LCD_PITCH;
    this.layer.height = h * LCD_PITCH;
    const lctx = this.layer.getContext('2d');
    if (!lctx) throw new Error('2d layer context unavailable');
    this.layerCtx = lctx;

    const tile = document.createElement('canvas');
    tile.width = LCD_PITCH;
    tile.height = LCD_PITCH;
    const tctx = tile.getContext('2d')!;
    tctx.fillStyle = '#000';
    tctx.fillRect(0, 0, LCD_PITCH, 1.2);
    tctx.fillRect(0, 0, 1.2, LCD_PITCH);
    this.gapPattern = lctx.createPattern(tile, 'repeat');
  }

  blit(fb: BitFB, targetCtx: CanvasRenderingContext2D, pal: SaverPalette): void {
    const inkRgb = hexToRgb(pal.ink);
    const bgRgb = hexToRgb(pal.bg);
    const isDarkBg = luma(bgRgb) < 128;

    // True physical LCD polarity:
    // - Light theme: bright smooth reflector (`bg`), dark lit LCD cells (`ink`) where bit === 1.
    // - Dark theme (inverted LCD): bright smooth reflector (`ink`, no grid!) where bit === 1,
    //   and dark lit LCD cells (`bg`, with pixel grid + drop shadow) everywhere bit === 0.
    const substrateColor = isDarkBg ? pal.ink : pal.bg;
    const cellRgb = isDarkBg ? bgRgb : inkRgb;

    const out = this.cellData.data;
    const src = fb.data;
    for (let i = 0; i < src.length; i++) {
      const isLitDarkCell = isDarkBg ? src[i] === 0 : src[i] === 1;
      const o = i * 4;
      if (isLitDarkCell) {
        out[o] = cellRgb[0];
        out[o + 1] = cellRgb[1];
        out[o + 2] = cellRgb[2];
        out[o + 3] = 255;
      } else {
        out[o + 3] = 0;
      }
    }

    const pxW = fb.w * LCD_PITCH;
    const pxH = fb.h * LCD_PITCH;

    // 1. Fill smooth unlit reflector substrate (no pixel grid)
    targetCtx.fillStyle = substrateColor;
    targetCtx.fillRect(0, 0, pxW, pxH);

    // 2. Build crisp dark LCD cells with 1.2px transparent gaps
    this.tinyCtx.putImageData(this.cellData, 0, 0);
    this.layerCtx.globalCompositeOperation = 'source-over';
    this.layerCtx.clearRect(0, 0, pxW, pxH);
    this.layerCtx.imageSmoothingEnabled = false;
    this.layerCtx.drawImage(this.tiny, 0, 0, fb.w, fb.h, 0, 0, pxW, pxH);
    if (this.gapPattern) {
      this.layerCtx.globalCompositeOperation = 'destination-out';
      this.layerCtx.fillStyle = this.gapPattern;
      this.layerCtx.fillRect(0, 0, pxW, pxH);
    }

    // 3. Draw dark LCD cells floating above the reflector, casting a soft shadow
    //    down-right (+4.8, +3.6 in canvas => +2.9, +4.7 on screen after rotateZ(24deg))
    targetCtx.save();
    targetCtx.shadowColor = isDarkBg ? 'rgba(0, 0, 0, 0.48)' : 'rgba(0, 0, 0, 0.34)';
    targetCtx.shadowBlur = 7;
    targetCtx.shadowOffsetX = 4.8;
    targetCtx.shadowOffsetY = 3.6;
    targetCtx.drawImage(this.layer, 0, 0);
    targetCtx.restore();
  }
}
