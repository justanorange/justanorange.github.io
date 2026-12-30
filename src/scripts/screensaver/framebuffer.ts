import { CHICAGO_GLYPHS, type Bitmap } from '../chicago-font';

/** Store one logical pixel per byte. Drawing clips to the scene and skips transparent cells. */
export class BitFB {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8Array;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Uint8Array(w * h);
  }

  clear(v: 0 | 1 = 0): void {
    this.data.fill(v);
  }

  set(x: number, y: number, v: 0 | 1): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.data[y * this.w + x] = v;
  }

  fillRect(x: number, y: number, w: number, h: number, v: 0 | 1): void {
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const x1 = Math.min(this.w, x + w);
    const y1 = Math.min(this.h, y + h);
    for (let j = y0; j < y1; j++) {
      const row = j * this.w;
      for (let i = x0; i < x1; i++) this.data[row + i] = v;
    }
  }

  hline(x: number, y: number, w: number, v: 0 | 1): void {
    this.fillRect(x, y, w, 1, v);
  }

  vline(x: number, y: number, h: number, v: 0 | 1): void {
    this.fillRect(x, y, 1, h, v);
  }

  rect(x: number, y: number, w: number, h: number, v: 0 | 1): void {
    this.hline(x, y, w, v);
    this.hline(x, y + h - 1, w, v);
    this.vline(x, y, h, v);
    this.vline(x + w - 1, y, h, v);
  }

  checker(): void {
    for (let y = 0; y < this.h; y++) {
      const row = y * this.w;
      for (let x = 0; x < this.w; x++) {
        this.data[row + x] = ((x + y) & 1) === 0 ? 0 : 1;
      }
    }
  }

  blit(bmp: Bitmap, x: number, y: number, invert = false): void {
    for (let j = 0; j < bmp.h; j++) {
      for (let i = 0; i < bmp.w; i++) {
        const v = bmp.data[j * bmp.w + i];
        if (v === 2) continue;
        this.set(x + i, y + j, (invert ? 1 - v : v) as 0 | 1);
      }
    }
  }

  textWidth(s: string): number {
    let w = 0;
    for (let i = 0; i < s.length; i++) {
      w += CHICAGO_GLYPHS[s.charCodeAt(i)]?.advance ?? 0;
    }
    return w;
  }

  drawText(x: number, y: number, s: string, v: 0 | 1 = 1): void {
    let cx = x;
    for (let i = 0; i < s.length; i++) {
      const g = CHICAGO_GLYPHS[s.charCodeAt(i)];
      if (!g) continue;
      for (let j = 0; j < g.bmp.h; j++) {
        for (let i2 = 0; i2 < g.bmp.w; i2++) {
          if (g.bmp.data[j * g.bmp.w + i2] === 1) this.set(cx + i2, y + j, v);
        }
      }
      cx += g.advance;
    }
  }
}
