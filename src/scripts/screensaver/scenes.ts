import { BMP_CURSOR, BMP_FLOVEN, BMP_HAPPY_MAC, BMP_KRANZ, BMP_RAYLAY, BMP_RMP, BMP_TRASH } from './bitmaps';
import { BitFB } from './framebuffer';
import {
  drawCalculatorWidget,
  drawClockWidget,
  drawDesktopIcon,
  drawInfoWindow,
  drawMenuBar,
  drawWindowFrame,
} from './widgets';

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

export const SHOTS: ShotDef[] = [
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
  // 4: Web Browser (glides horizontally right -> left, 180°)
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
      drawWindowFrame(fb, bx, by, bw, bh, 'Web 1.0', true, true);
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

/** Shuffle scene indices without repeating the preceding bag’s final scene at the boundary. */
export function nextShuffledBag(lastShot: number): number[] {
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
