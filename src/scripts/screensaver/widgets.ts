import type { Bitmap } from '../chicago-font';
import { BMP_ORANGE } from './bitmaps';
import { BitFB } from './framebuffer';

/** Use the shot timestamp so the menu and clock agree across a minute boundary. */
export function drawMenuBar(fb: BitFB, now: Date): void {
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

/** Center the label below its bitmap and invert both when selected. */
export function drawDesktopIcon(fb: BitFB, bmp: Bitmap, label: string, x: number, y: number, selected = false): void {
  fb.blit(bmp, x, y, selected);
  const lw = fb.textWidth(label) + 6;
  const lx = x + Math.floor(bmp.w / 2) - Math.floor(lw / 2);
  fb.fillRect(lx, y + bmp.h + 2, lw, 13, selected ? 1 : 0);
  fb.drawText(lx + 3, y + bmp.h + 1, label, selected ? 0 : 1);
}

/** Paint the frame and optional scrollbar before the caller fills the content area. */
export function drawWindowFrame(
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

/** Clip project copy above the action row in smaller overlapping windows. */
export function drawInfoWindow(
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

/** Center a fixed-width time and short date in the clock window. */
export function drawClockWidget(fb: BitFB, x: number, y: number, now: Date, active: boolean): void {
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

/** Draw the compact, noninteractive calculator used in the RMP scene. */
export function drawCalculatorWidget(fb: BitFB, x: number, y: number): void {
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
