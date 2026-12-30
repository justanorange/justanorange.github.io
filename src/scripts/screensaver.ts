// macOS Sequoia "Macintosh"-inspired True Isometric LCD Pixel Screen Saver
// True orthographic isometry (rotateX 54.7356deg, rotateZ -45deg), fast
// supersampled LCD pixel-cell rendering (<2ms), 6 distinct shuffled views
// (never repeating back-to-back), and silky 60fps GPU-composited linear glides.

import { CHICAGO_GLYPHS, type Bitmap } from './chicago-font.ts';

type SaverPalette = { label: string; bg: string; ink: string };

const LIGHT_PALETTES: SaverPalette[] = [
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

const ALL_PALETTES: SaverPalette[] = [...LIGHT_PALETTES, ...DARK_PALETTES];

const SCENE_W = 280;
const SCENE_H = 200;
const LCD_PITCH = 12; // ultra-macro 12px pitch (10.5px lit cell + 1.5px substrate gap)
const SHOT_DURATION = 9.5;
const FADE_SEC = 1.2;

function parseBmp(rows: string[]): Bitmap {
  const h = rows.length;
  const w = h > 0 ? rows[0].length : 0;
  const data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const r = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = r[x];
      data[y * w + x] = ch === '#' ? 1 : ch === '.' ? 0 : 2;
    }
  }
  return { w, h, data };
}

const BMP_HAPPY_MAC = parseBmp([
  '  ############  ',
  '  #..........#  ',
  '  #.########.#  ',
  '  #.#......#.#  ',
  '  #.#.#..#.#.#  ',
  '  #.#..#...#.#  ',
  '  #.#.#..#.#.#  ',
  '  #.#..##..#.#  ',
  '  #.########.#  ',
  '  #..........#  ',
  '  #.##...###.#  ',
  '  #..........#  ',
  '  ############  ',
  '   #........#   ',
  '   ##########   ',
]);

const BMP_KRANZ = parseBmp([
  '       ###       ',
  '     ##.#.##     ',
  '   ##...#...##   ',
  ' ##.....#.....## ',
  '###.....#.....###',
  ' #.#...###...#.# ',
  ' #..#.#...#.#..# ',
  ' #....#.#.#....# ',
  ' #..#.#...#.#..# ',
  ' #.#...###...#.# ',
  '###.....#.....###',
  ' ##.....#.....## ',
  '   ##...#...##   ',
  '     ##.#.##     ',
  '       ###       ',
]);

const BMP_FLOVEN = parseBmp([
  '################',
  '#..............#',
  '#.############.#',
  '#.###########..#',
  '#.###..........#',
  '#.#########....#',
  '#.########.....#',
  '#.###..........#',
  '#.###..........#',
  '#.###..........#',
  '#.###..........#',
  '#..............#',
  '################',
]);

const BMP_RAYLAY = parseBmp([
  '################',
  '#..............#',
  '#.##..######...#',
  '#.###..######..#',
  '#.###......###.#',
  '#.###......###.#',
  '#.###########..#',
  '#.###..####....#',
  '#.###...####...#',
  '#.###....####..#',
  '#.###.....####.#',
  '#..............#',
  '################',
]);

const BMP_RMP = parseBmp([
  '##################',
  '#.#..............#',
  '##################',
  '#................#',
  '#..#.............#',
  '#...#............#',
  '#....#...........#',
  '#...#....######..#',
  '#..#.....######..#',
  '#................#',
  '##################',
]);

const BMP_TRASH = parseBmp([
  '    ######    ',
  '  ##########  ',
  ' ############ ',
  '  #........#  ',
  '  #.#.##.#.#  ',
  '  #.#.##.#.#  ',
  '  #.#.##.#.#  ',
  '  #.#.##.#.#  ',
  '  #.#.##.#.#  ',
  '  #.#.##.#.#  ',
  '  #........#  ',
  '  ##########  ',
]);

const BMP_WATCH = parseBmp([
  '   #######   ',
  '   #.....#   ',
  '  #########  ',
  ' #.........# ',
  ' #....#....# ',
  ' #....#....# ',
  ' #....###..##',
  ' #.........# ',
  ' #.........# ',
  '  #########  ',
  '   #.....#   ',
  '   #######   ',
]);

const BMP_CURSOR = parseBmp([
  '#       ',
  '##      ',
  '#.#     ',
  '#..#    ',
  '#...#   ',
  '#....#  ',
  '#.....# ',
  '#......#',
  '#....###',
  '#..##   ',
  '#.#     ',
  '##      ',
]);

const BMP_ORANGE = parseBmp([
  '     ###  ',
  '    ###   ',
  '          ',
  '  ######  ',
  ' ##.##### ',
  '##.#######',
  '##########',
  ' ######## ',
  '  ######  ',
]);

// ---- 1-bit Framebuffer ----------------------------------------------------

class BitFB {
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

// ---- System 7 UI Primitives -----------------------------------------------

function drawMenuBar(fb: BitFB, now: Date): void {
  fb.fillRect(0, 0, fb.w, 19, 0);
  fb.hline(0, 18, fb.w, 1);
  fb.blit(BMP_ORANGE, 12, 4);
  fb.drawText(32, 1, 'File', 1);
  fb.drawText(66, 1, 'Projects', 1);
  fb.drawText(128, 1, 'View', 1);
  fb.drawText(168, 1, 'Special', 1);
  const hh = now.getHours() % 12 || 12;
  const mm = String(now.getMinutes()).padStart(2, '0');
  const clockStr = `${hh}:${mm} ${now.getHours() < 12 ? 'AM' : 'PM'}`;
  fb.drawText(fb.w - fb.textWidth(clockStr) - 12, 1, clockStr, 1);
}

function drawDesktopIcon(fb: BitFB, bmp: Bitmap, label: string, x: number, y: number, selected = false): void {
  fb.blit(bmp, x, y, selected);
  const lw = fb.textWidth(label) + 6;
  const lx = x + Math.floor(bmp.w / 2) - Math.floor(lw / 2);
  fb.fillRect(lx, y + bmp.h + 2, lw, 13, selected ? 1 : 0);
  fb.drawText(lx + 3, y + bmp.h + 1, label, selected ? 0 : 1);
}

function drawWindowFrame(
  fb: BitFB,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  active: boolean,
  withScrollbar = true,
): void {
  fb.fillRect(x + 2, y + 2, w, h, 1);
  fb.fillRect(x, y, w, h, 0);
  fb.rect(x, y, w, h, 1);

  const tbH = 19;
  fb.hline(x, y + tbH - 1, w, 1);
  const tw = fb.textWidth(title);
  if (active) {
    for (let sy = y + 4; sy <= y + 14; sy += 2) fb.hline(x + 3, sy, w - 6, 1);
    fb.fillRect(x + 7, y + 3, 13, 13, 0);
    fb.rect(x + 8, y + 4, 11, 11, 1);
    fb.fillRect(x + w - 20, y + 3, 13, 13, 0);
    fb.rect(x + w - 19, y + 4, 11, 11, 1);
    fb.rect(x + w - 19, y + 4, 6, 6, 1);
    const plateW = Math.min(w - 46, tw + 10);
    const px = x + Math.floor((w - plateW) / 2);
    fb.fillRect(px, y + 1, plateW, 17, 0);
    fb.drawText(px + 5, y + 1, title, 1);
  } else {
    fb.drawText(x + Math.floor((w - tw) / 2), y + 1, title, 1);
  }

  if (withScrollbar) {
    const sbX = x + w - 15;
    fb.vline(sbX, y + tbH, h - tbH - 1, 1);
    if (active) {
      fb.hline(sbX, y + tbH + 14, 15, 1);
      fb.hline(sbX, y + h - 30, 15, 1);
      fb.hline(sbX, y + h - 15, 15, 1);
      fb.rect(sbX + 5, y + h - 10, 7, 7, 1);
      fb.fillRect(sbX + 3, y + h - 12, 5, 5, 0);
      fb.rect(sbX + 3, y + h - 12, 5, 5, 1);
      for (let yy = y + tbH + 16; yy < y + h - 31; yy++) {
        for (let xx = sbX + 1; xx < x + w - 1; xx++) {
          if ((xx + yy) % 2 === 0) fb.set(xx, yy, 1);
        }
      }
      const ty = y + tbH + 20;
      fb.fillRect(sbX + 1, ty, 13, 18, 0);
      fb.rect(sbX, ty, 15, 18, 1);
    }
  }
}

function drawInfoWindow(
  fb: BitFB,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  active: boolean,
  icon: Bitmap | null,
  heading: string,
  lines: string[],
  button?: string,
): void {
  drawWindowFrame(fb, x, y, w, h, title, active, true);
  let cy = y + 27;
  const cx = x + 10;
  const right = x + w - 24;
  if (icon) {
    fb.blit(icon, cx, cy);
    fb.drawText(cx + icon.w + 8, cy + 1, heading, 1);
    fb.drawText(cx + icon.w + 9, cy + 1, heading, 1);
    cy += Math.max(icon.h, 16) + 5;
  } else {
    fb.drawText(cx, cy, heading, 1);
    fb.drawText(cx + 1, cy, heading, 1);
    cy += 18;
  }
  fb.hline(cx, cy - 2, Math.max(10, right - cx), 1);
  cy += 5;
  for (const line of lines) {
    if (cy + 14 > y + h - 22) break;
    fb.drawText(cx, cy, line, 1);
    cy += 15;
  }
  if (button) {
    const bw = Math.max(54, fb.textWidth(button) + 18);
    const bx = right - bw;
    const by = y + h - 22;
    fb.rect(bx - 2, by - 2, bw + 4, 19, 1);
    fb.fillRect(bx - 1, by - 1, bw + 2, 17, 0);
    fb.rect(bx, by, bw, 15, 1);
    fb.drawText(bx + Math.floor((bw - fb.textWidth(button)) / 2), by - 1, button, 1);
  }
}

function drawClockWidget(fb: BitFB, x: number, y: number, now: Date, active: boolean): void {
  const w = 148;
  const h = 84;
  drawWindowFrame(fb, x, y, w, h, 'Clock', active, false);
  const hh = String(now.getHours() % 12 || 12).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ampm = now.getHours() < 12 ? 'AM' : 'PM';
  const timeStr = `${hh}:${mm} ${ampm}`;
  const dateStr = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  fb.drawText(x + Math.floor((w - fb.textWidth(timeStr)) / 2), y + 30, timeStr, 1);
  fb.drawText(x + Math.floor((w - fb.textWidth(dateStr)) / 2), y + 52, dateStr, 1);
}

function drawCalculatorWidget(fb: BitFB, x: number, y: number): void {
  const w = 112;
  const h = 142;
  drawWindowFrame(fb, x, y, w, h, 'Calculator', false, false);
  fb.rect(x + 8, y + 26, w - 16, 18, 1);
  fb.drawText(x + w - 42, y + 27, '1984', 1);
  const keys = ['C', '=', '/', '*', '7', '8', '9', '-', '4', '5', '6', '+', '1', '2', '3', '.'];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const kx = x + 8 + c * 24;
      const ky = y + 50 + r * 21;
      fb.rect(kx, ky, 21, 18, 1);
      fb.hline(kx + 1, ky + 18, 21, 1);
      fb.vline(kx + 21, ky + 1, 18, 1);
      const ch = keys[r * 4 + c];
      fb.drawText(kx + Math.floor((21 - fb.textWidth(ch)) / 2), ky + 1, ch, 1);
    }
  }
}

// ---- 6 Distinct Macro Views (shuffled, glides always off-axis) ------------
// Plane is tilted with rotateX(26deg) rotateZ(24deg):
//   UI X-axis sits at +21.8° on screen, UI Y-axis sits at +116.3°.
// Every shot glides at 0°, 90°, 180°, -90°, -30°, or +150° — always 22°–68°
// off both UI axes, never sliding along window borders.

type ShotDef = {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  scale: number;
  draw: (fb: BitFB, now: Date) => void;
};

const SHOTS: ShotDef[] = [
  // 0: Menu Bar + Kranz window (glides horizontally left -> right, 0°)
  {
    fromX: -120,
    fromY: 0,
    toX: 120,
    toY: 0,
    scale: 1.18,
    draw(fb, now) {
      fb.clear(0);
      drawMenuBar(fb, now);
      drawDesktopIcon(fb, BMP_KRANZ, 'Kranz', 224, 34, true);
      drawDesktopIcon(fb, BMP_TRASH, 'Trash', 226, 138);
      drawInfoWindow(
        fb,
        24,
        34,
        186,
        134,
        'Kranz',
        true,
        BMP_KRANZ,
        'Kranz',
        ['Local, Docker & SSH', 'stacks from terminal.', 'TUI, CLI, and MCP.'],
        'Open',
      );
      fb.blit(BMP_CURSOR, 152, 46);
    },
  },
  // 1: Floven + Raylay overlapping windows (glides vertically top -> bottom, +90°)
  {
    fromX: 0,
    fromY: -78,
    toX: 0,
    toY: 78,
    scale: 0.88,
    draw(fb, now) {
      fb.clear(0);
      drawMenuBar(fb, now);
      drawInfoWindow(
        fb,
        20,
        28,
        168,
        112,
        'Floven',
        false,
        BMP_FLOVEN,
        'Floven',
        ['One contract from', 'track() to TTL.', 'ClickHouse SDK.'],
      );
      drawInfoWindow(
        fb,
        88,
        74,
        174,
        116,
        'Raylay',
        true,
        BMP_RAYLAY,
        'Raylay',
        ['Rooms, WebRTC &', 'P2P in TypeScript.', 'QR pairing.'],
        'Open',
      );
      fb.blit(BMP_CURSOR, 212, 86);
    },
  },
  // 2: Calculator + RMP (glides obliquely up-right, -30°)
  {
    fromX: -102,
    fromY: 59,
    toX: 102,
    toY: -59,
    scale: 1.08,
    draw(fb, now) {
      fb.clear(0);
      drawMenuBar(fb, now);
      drawCalculatorWidget(fb, 18, 34);
      drawInfoWindow(
        fb,
        112,
        42,
        156,
        134,
        'RMP',
        true,
        BMP_RMP,
        'RMP',
        ['Reverse Meat Proxy', 'Agent Skill for', 'Claude & Codex.'],
        'Open',
      );
      fb.blit(BMP_CURSOR, 198, 54);
    },
  },
  // 3: Hello. + Projects Finder window (glides obliquely down-left, +150°)
  {
    fromX: 90,
    fromY: -52,
    toX: -90,
    toY: 52,
    scale: 0.76,
    draw(fb, now) {
      fb.clear(0);
      drawMenuBar(fb, now);
      const wx = 22;
      const wy = 28;
      const ww = 136;
      const wh = 48;
      fb.fillRect(wx + 2, wy + 2, ww, wh, 1);
      fb.fillRect(wx, wy, ww, wh, 0);
      fb.rect(wx, wy, ww, wh, 1);
      fb.rect(wx + 3, wy + 3, ww - 6, wh - 6, 1);
      fb.blit(BMP_HAPPY_MAC, wx + 14, wy + 16);
      fb.drawText(wx + 40, wy + 17, 'Hello.', 1);

      const fx = 34;
      const fy = 86;
      const fw = 228;
      const fh = 96;
      drawWindowFrame(fb, fx, fy, fw, fh, 'Projects', true, true);
      fb.hline(fx, fy + 31, fw - 15, 1);
      fb.hline(fx, fy + 33, fw - 15, 1);
      const meta = '4 items   Open Source';
      fb.drawText(fx + Math.floor((fw - 15 - fb.textWidth(meta)) / 2), fy + 18, meta, 1);

      drawDesktopIcon(fb, BMP_KRANZ, 'Kranz', fx + 14, fy + 44, true);
      drawDesktopIcon(fb, BMP_FLOVEN, 'Floven', fx + 64, fy + 44);
      drawDesktopIcon(fb, BMP_RAYLAY, 'Raylay', fx + 116, fy + 44);
      drawDesktopIcon(fb, BMP_RMP, 'RMP', fx + 166, fy + 44);
      fb.blit(BMP_CURSOR, fx + 24, fy + 56);
    },
  },
  // 4: MacWeb 1.1 Browser (glides horizontally right -> left, 180°)
  {
    fromX: 115,
    fromY: 0,
    toX: -115,
    toY: 0,
    scale: 0.98,
    draw(fb, now) {
      fb.clear(0);
      drawMenuBar(fb, now);
      const bx = 22;
      const by = 30;
      const bw = 236;
      const bh = 152;
      drawWindowFrame(fb, bx, by, bw, bh, 'MacWeb 1.1', true, true);
      fb.hline(bx, by + 37, bw - 15, 1);
      fb.drawText(bx + 8, by + 20, 'URL:', 1);
      fb.rect(bx + 38, by + 21, 174, 13, 1);
      fb.drawText(bx + 42, by + 20, 'kranz-org.github.io', 1);
      fb.blit(BMP_KRANZ, bx + 14, by + 48);
      fb.drawText(bx + 38, by + 49, 'Kranz', 1);
      fb.drawText(bx + 39, by + 49, 'Kranz', 1);
      fb.hline(bx + 14, by + 68, 188, 1);
      fb.drawText(bx + 14, by + 76, 'Local, Docker & SSH', 1);
      fb.drawText(bx + 14, by + 92, 'dev stack + MCP.', 1);
      fb.rect(bx + 14, by + 112, 188, 24, 1);
      fb.drawText(bx + 22, by + 116, '$ kranz up', 1);
      fb.blit(BMP_CURSOR, bx + 140, by + 122);
    },
  },
  // 5: Display Control Panel + Clock (glides vertically bottom -> top, -90°)
  {
    fromX: 0,
    fromY: 88,
    toX: 0,
    toY: -88,
    scale: 1.28,
    draw(fb, now) {
      fb.clear(0);
      drawMenuBar(fb, now);
      drawClockWidget(fb, 118, 26, now, false);
      const dx = 22;
      const dy = 66;
      const dw = 176;
      const dh = 118;
      drawWindowFrame(fb, dx, dy, dw, dh, 'Display', true, false);
      fb.drawText(dx + 12, dy + 24, 'PRESETS', 1);
      const presets = ['Paper', 'Bondi', 'Midnight', 'Amber'];
      for (let i = 0; i < presets.length; i++) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const px = dx + 12 + col * 78;
        const py = dy + 42 + row * 24;
        const active = i === 0;
        fb.fillRect(px, py, 72, 19, active ? 1 : 0);
        fb.rect(px, py, 72, 19, 1);
        fb.drawText(px + 6, py + 2, presets[i], active ? 0 : 1);
      }
      fb.rect(dx + 110, dy + 94, 52, 16, 1);
      fb.drawText(dx + 120, dy + 94, 'Done', 1);
      fb.blit(BMP_CURSOR, dx + 44, dy + 52);
    },
  },
];

// ---- Fast Macro LCD Renderer with Sequoia Pixel Depth ---------------------

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

class FastLcdBlitter {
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
    const isDarkBg = 0.299 * bgRgb[0] + 0.587 * bgRgb[1] + 0.114 * bgRgb[2] < 128;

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

// ---- Non-repeating shuffled shot queue ------------------------------------

function nextShuffledBag(lastShot: number): number[] {
  const bag = SHOTS.map((_, i) => i);
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  if (bag.length > 1 && bag[0] === lastShot) {
    [bag[0], bag[1]] = [bag[1], bag[0]];
  }
  return bag;
}

// ---- Public Controller ----------------------------------------------------

export type ThemeSnapshot = {
  label: string;
  bg: string;
  ink: string;
  isDark: boolean;
};

export type ScreensaverController = {
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
};

export function createScreensaver(getTheme: () => ThemeSnapshot): ScreensaverController {
  let overlay: HTMLDivElement | null = null;
  let stageEl: HTMLDivElement | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let fb: BitFB | null = null;
  let blitter: FastLcdBlitter | null = null;
  let hintEl: HTMLDivElement | null = null;
  let hintTimer: number | null = null;
  let enteredFullscreenBySaver = false;
  let rafId = 0;
  let lastTs = 0;
  let shotElapsed = 0;
  let shotPalettes: SaverPalette[] = LIGHT_PALETTES;
  let paletteIdx = 0;
  let manualPalette = false;
  let bag: number[] = [];
  let currentShot = 0;

  const isReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const doc = document as Document & {
    webkitFullscreenEnabled?: boolean;
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => Promise<void> | void;
  };
  const rootEl = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };

  const canFullscreen = (): boolean =>
    Boolean(
      doc.fullscreenEnabled ||
        doc.webkitFullscreenEnabled ||
        rootEl.requestFullscreen ||
        rootEl.webkitRequestFullscreen,
    );

  const isFullscreen = (): boolean => Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);

  const toggleFullscreen = () => {
    if (!canFullscreen()) return;
    if (isFullscreen()) {
      enteredFullscreenBySaver = false;
      try {
        const res = doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.();
        Promise.resolve(res).catch(() => {});
      } catch {}
    } else {
      enteredFullscreenBySaver = true;
      try {
        const res = rootEl.requestFullscreen ? rootEl.requestFullscreen() : rootEl.webkitRequestFullscreen?.();
        Promise.resolve(res).catch(() => {
          enteredFullscreenBySaver = false;
        });
      } catch {
        enteredFullscreenBySaver = false;
      }
    }
  };

  const activePalette = (): SaverPalette => {
    const list = manualPalette ? ALL_PALETTES : shotPalettes;
    return list[paletteIdx % list.length];
  };

  const buildThemePalettes = (theme: ThemeSnapshot): SaverPalette[] => {
    const family = theme.isDark ? DARK_PALETTES : LIGHT_PALETTES;
    const current: SaverPalette = { label: theme.label, bg: theme.bg, ink: theme.ink };
    const rest = family.filter(
      (p) => p.bg.toLowerCase() !== theme.bg.toLowerCase() || p.ink.toLowerCase() !== theme.ink.toLowerCase(),
    );
    return [current, ...rest];
  };

  const showHint = (text: string, durationMs = 2600) => {
    if (!hintEl) return;
    hintEl.textContent = text;
    hintEl.classList.add('is-visible');
    if (hintTimer !== null) window.clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => hintEl?.classList.remove('is-visible'), durationMs);
  };

  const syncBackdrop = () => {
    if (overlay) overlay.style.background = activePalette().bg;
  };

  const drawCurrentShot = () => {
    if (!fb || !ctx || !blitter) return;
    SHOTS[currentShot].draw(fb, new Date());
    blitter.blit(fb, ctx, activePalette());
  };

  const advanceShot = () => {
    if (bag.length === 0) bag = nextShuffledBag(currentShot);
    currentShot = bag.shift()!;
    shotElapsed = 0;
    if (!manualPalette && shotPalettes.length > 1) {
      paletteIdx = (paletteIdx + 1) % shotPalettes.length;
      syncBackdrop();
    }
    drawCurrentShot();
  };

  const applyTransformAndOpacity = () => {
    if (!stageEl) return;
    const shot = SHOTS[currentShot];
    const frac = isReduced() ? 0.5 : Math.min(1, shotElapsed / SHOT_DURATION);

    let opacity = 1;
    if (!isReduced()) {
      if (shotElapsed < FADE_SEC) opacity = shotElapsed / FADE_SEC;
      else if (shotElapsed > SHOT_DURATION - FADE_SEC) {
        opacity = Math.max(0, (SHOT_DURATION - shotElapsed) / FADE_SEC);
      }
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const baseScale = Math.max(0.35, Math.min(1.35, Math.hypot(vw, vh) / Math.hypot(1280, 800)));
    const tx = (shot.fromX + (shot.toX - shot.fromX) * frac) * baseScale;
    const ty = (shot.fromY + (shot.toY - shot.fromY) * frac) * baseScale;

    // Ensure the rotated 2800x2000 LCD canvas (rotateX 26deg, rotateZ 24deg)
    // always covers the full viewport across the entire glide on any aspect ratio.
    const maxTx = Math.max(Math.abs(shot.fromX), Math.abs(shot.toX)) * baseScale;
    const maxTy = Math.max(Math.abs(shot.fromY), Math.abs(shot.toY)) * baseScale;
    const coverW = (0.914 * (vw + 2 * maxTx) + 0.452 * (vh + 2 * maxTy)) / 2800;
    const coverH = (0.407 * (vw + 2 * maxTx) + 1.016 * (vh + 2 * maxTy)) / 2000;
    const minCover = Math.max(coverW, coverH) * 1.03;
    const vwScale = Math.max(minCover, baseScale * shot.scale);

    stageEl.style.opacity = opacity.toFixed(3);
    stageEl.style.transform =
      `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${vwScale.toFixed(3)}) rotateX(26deg) rotateZ(24deg)`;
  };

  const loop = (ts: number) => {
    rafId = 0;
    if (!overlay) return;
    const dt = lastTs > 0 ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
    lastTs = ts;
    shotElapsed += dt;

    if (shotElapsed >= SHOT_DURATION) {
      if (stageEl) stageEl.style.opacity = '0';
      advanceShot();
    }
    applyTransformAndOpacity();
    if (!isReduced()) rafId = requestAnimationFrame(loop);
  };

  const cyclePalette = (dir: 1 | -1 = 1, viaTouch = false) => {
    if (!manualPalette) {
      const cur = activePalette();
      const idx = ALL_PALETTES.findIndex((p) => p.label === cur.label);
      manualPalette = true;
      paletteIdx = (idx + dir + ALL_PALETTES.length) % ALL_PALETTES.length;
    } else {
      paletteIdx = (paletteIdx + dir + ALL_PALETTES.length) % ALL_PALETTES.length;
    }
    syncBackdrop();
    drawCurrentShot();
    if (viaTouch) {
      showHint(`Palette: ${activePalette().label} (swipe for next, tap to return)`);
    } else {
      const fsPart = canFullscreen() ? ', F for full screen' : '';
      showHint(`Palette: ${activePalette().label} (Space to cycle${fsPart}, Click or Esc to exit)`);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!overlay) return;
    e.preventDefault();
    e.stopPropagation();
    const noMod = !e.metaKey && !e.ctrlKey && !e.altKey;
    if (noMod && (e.code === 'Space' || e.code === 'KeyC' || e.key === ' ' || e.key.toLowerCase() === 'c')) {
      cyclePalette(1, false);
      return;
    }
    if (noMod && (e.code === 'KeyF' || e.key.toLowerCase() === 'f') && canFullscreen()) {
      toggleFullscreen();
      return;
    }
    close();
  };

  const onResize = () => {
    applyTransformAndOpacity();
  };

  const onFullscreenChange = () => {
    if (!isFullscreen()) enteredFullscreenBySaver = false;
    applyTransformAndOpacity();
    showHint(isFullscreen() ? 'Full Screen (press F to exit)' : 'Windowed (press F for full screen)');
  };

  const open = () => {
    if (overlay) return;
    enteredFullscreenBySaver = false;
    overlay = document.createElement('div');
    overlay.className = 's7-screensaver';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Macintosh Isometric LCD Screen Saver');

    stageEl = document.createElement('div');
    stageEl.className = 's7-screensaver-stage';

    canvas = document.createElement('canvas');
    canvas.className = 's7-screensaver-canvas';
    canvas.width = SCENE_W * LCD_PITCH;
    canvas.height = SCENE_H * LCD_PITCH;
    ctx = canvas.getContext('2d');
    fb = new BitFB(SCENE_W, SCENE_H);
    blitter = new FastLcdBlitter(SCENE_W, SCENE_H);

    stageEl.appendChild(canvas);
    overlay.appendChild(stageEl);

    hintEl = document.createElement('div');
    hintEl.className = 's7-screensaver-hint';
    overlay.appendChild(hintEl);

    let touchStart: { id: number; x: number; y: number } | null = null;
    overlay.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') {
        close();
        return;
      }
      touchStart = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    overlay.addEventListener('pointerup', (e) => {
      if (!touchStart || e.pointerId !== touchStart.id) return;
      const dx = e.clientX - touchStart.x;
      const dy = e.clientY - touchStart.y;
      touchStart = null;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        cyclePalette(dx < 0 ? 1 : -1, true);
        return;
      }
      close();
    });
    overlay.addEventListener('pointercancel', () => {
      touchStart = null;
    });
    document.body.appendChild(overlay);

    shotPalettes = buildThemePalettes(getTheme());
    manualPalette = false;
    paletteIdx = 0;
    lastTs = 0;
    bag = nextShuffledBag(-1);
    currentShot = bag.shift()!;
    shotElapsed = 0;

    syncBackdrop();
    drawCurrentShot();
    applyTransformAndOpacity();
    const isTouchOnly =
      window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
    showHint(
      isTouchOnly
        ? 'Swipe for palette, or tap to return'
        : canFullscreen()
          ? 'Press Space for palette, F for full screen, or click to exit'
          : 'Press Space for palette, or click to exit',
      3400,
    );

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    if (!isReduced()) rafId = requestAnimationFrame(loop);
  };

  const close = () => {
    if (!overlay) return;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (hintTimer !== null) {
      window.clearTimeout(hintTimer);
      hintTimer = null;
    }
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('fullscreenchange', onFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    if (enteredFullscreenBySaver && isFullscreen()) {
      enteredFullscreenBySaver = false;
      try {
        const res = doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.();
        Promise.resolve(res).catch(() => {});
      } catch {}
    }
    overlay.remove();
    overlay = null;
    stageEl = null;
    canvas = null;
    ctx = null;
    fb = null;
    blitter = null;
    hintEl = null;
  };

  return {
    open,
    close,
    isOpen: () => overlay !== null,
  };
}
