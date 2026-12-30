import type { PageId } from '../../data/pages';
import { layoutIcons } from '../desktop/icons';
import { MENUBAR_H, clamp, snapToDevicePixel } from '../ui/geometry';
import { playZoomRects } from '../ui/motion';
import { type WindowBounds, type WindowRecord } from './types';

/** Fixed accessories omit both the zoom box and resize handle. */
export function isFixedSize(id: PageId): boolean {
  return id === 'calculator' || id === 'sound';
}

/** Snap displayed coordinates while preserving logical bounds between drags. */
export function applyWindowRect(rec: WindowRecord): void {
  rec.el.style.left = `${snapToDevicePixel(rec.x)}px`;
  rec.el.style.top = `${snapToDevicePixel(rec.y)}px`;
  rec.el.style.width = `${snapToDevicePixel(rec.w)}px`;
  rec.el.style.height = `${snapToDevicePixel(rec.h)}px`;
}

function defaultWindowSize(id: PageId, vw: number, vh: number): { w: number; h: number } {
  if (id === 'browser') return { w: Math.min(1060, vw - 140), h: Math.min(680, vh - 36) };
  if (id === 'photo') return { w: 460, h: 520 };
  if (id === 'calculator') return { w: 174, h: 274 };
  if (id === 'sound') return { w: Math.min(344, vw - 16), h: 236 };
  if (id === 'display') return { w: 380, h: 475 };
  if (id === 'trash') return { w: 470, h: 250 };
  if (id === 'about') return { w: 580, h: 580 };
  return { w: 580, h: 500 };
}

/** Compute desktop-relative bounds with the open window count as the cascade offset. */
export function initialBounds(id: PageId, count: number): WindowBounds {
  const vw = window.innerWidth;
  const vh = window.innerHeight - MENUBAR_H;
  const isMobile = vw <= 640;
  const cascade = count * 22;
  const def = defaultWindowSize(id, vw, vh);
  const fixedSize = isFixedSize(id);
  const w =
    fixedSize
      ? def.w
      : isMobile
        ? Math.max(280, vw - 16)
        : Math.max(320, Math.min(def.w, vw - 32));
  const h =
    fixedSize
      ? def.h
      : isMobile
        ? Math.min(def.h + 60, vh - 16)
        : Math.max(200, Math.min(def.h, vh - 28));
  const x =
    id === 'calculator'
      ? isMobile
        ? 16
        : clamp(116, 12, Math.max(12, vw - w - 12))
      : isMobile
        ? Math.max(8, Math.floor((vw - w) / 2))
        : id === 'browser'
          ? clamp(Math.floor((vw - w) / 2) - 44, 12, Math.max(12, vw - w - 12))
          : clamp(Math.floor((vw - w) / 2) - 36 + cascade, 12, Math.max(12, vw - w - 12));
  const y =
    id === 'calculator'
      ? clamp(18, 12, Math.max(12, vh - h - 12))
      : isMobile
        ? 8
        : id === 'browser'
          ? clamp(14, 10, Math.max(10, vh - h - 10))
          : clamp(22 + cascade, 12, Math.max(12, vh - h - 12));
  return { x, y, w, h };
}

/** Keep a restored window visible after dragging its collapsed title bar to the bottom edge. */
export function setShaded(rec: WindowRecord, shaded: boolean): void {
  const changed = rec.shaded !== shaded;
  rec.shaded = shaded;
  rec.el.classList.toggle('is-shaded', shaded);
  if (changed && !shaded) {
    rec.y = clamp(rec.y, 0, Math.max(0, window.innerHeight - MENUBAR_H - rec.h));
    applyWindowRect(rec);
    window.setTimeout(() => {
      if (rec.el.isConnected) rec.syncScroll();
    }, 140);
  }
}

/** Save bounds for restore and constrain them to the current viewport. */
export function toggleZoom(rec: WindowRecord): void {
  if (isFixedSize(rec.id)) return;
  const fromRect = rec.el.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight - MENUBAR_H;

  let nextX = rec.x;
  let nextY = rec.y;
  let nextW = rec.w;
  let nextH = rec.h;

  if (!rec.zoomed) {
    rec.saved = { x: rec.x, y: rec.y, w: rec.w, h: rec.h };
    nextX = 8;
    nextY = 8;
    nextW = Math.max(280, vw - 16);
    nextH = Math.max(180, vh - 16);
    rec.zoomed = true;
    setShaded(rec, false);
  } else if (rec.saved) {
    nextW = Math.min(rec.saved.w, vw - 16);
    nextH = Math.min(rec.saved.h, vh - 16);
    nextX = clamp(rec.saved.x, 0, Math.max(0, vw - nextW));
    nextY = clamp(rec.saved.y, 0, Math.max(0, vh - nextH));
    rec.saved = null;
    rec.zoomed = false;
  }

  const apply = () => {
    if (!rec.el.isConnected) return;
    rec.x = nextX;
    rec.y = nextY;
    rec.w = nextW;
    rec.h = nextH;
    applyWindowRect(rec);
    requestAnimationFrame(() => rec.syncScroll());
  };

  playZoomRects(
    { left: fromRect.left, top: fromRect.top, width: fromRect.width, height: fromRect.height },
    { left: nextX, top: nextY + MENUBAR_H, width: nextW, height: nextH },
    apply,
  );
}

/** Reset icon positions and cascade windows in creation order. */
export function cleanUpDesktop(windows: readonly WindowRecord[]): void {
  layoutIcons();
  const vw = window.innerWidth;
  const vh = window.innerHeight - MENUBAR_H;
  windows.forEach((rec, i) => {
    rec.shaded = false;
    rec.zoomed = false;
    rec.saved = null;
    rec.el.classList.remove('is-shaded');
    const def = defaultWindowSize(rec.id, vw, vh);
    const fixedSize = isFixedSize(rec.id);
    rec.w = fixedSize ? def.w : vw <= 640 ? vw - 16 : Math.min(def.w, vw - 32);
    rec.h = fixedSize ? def.h : Math.min(def.h, vh - 28);
    rec.x = vw <= 640
      ? Math.floor((vw - rec.w) / 2)
      : clamp(Math.floor((vw - rec.w) / 2) - 36 + i * 22, 12, Math.max(12, vw - rec.w - 12));
    rec.y = clamp(24 + i * 22, 12, Math.max(12, vh - rec.h - 12));
    applyWindowRect(rec);
    requestAnimationFrame(() => rec.syncScroll());
  });
}

/** Arrange resizable windows, overlapping rows on short screens. */
export function tileWindows(windows: readonly WindowRecord[]): void {
  if (windows.length === 0) return;
  const resizable = windows.filter((w) => !isFixedSize(w.id));
  const calc = windows.find((w) => w.id === 'calculator');
  if (calc) {
    calc.shaded = false;
    calc.el.classList.remove('is-shaded');
    calc.x = window.innerWidth <= 640 ? 16 : 116;
    calc.y = 18;
    applyWindowRect(calc);
  }
  if (resizable.length === 0) return;
  const vw = window.innerWidth - 240; // leave desktop icons visible on right
  const usableW = vw >= 560 ? vw : window.innerWidth - 16;
  const vh = window.innerHeight - MENUBAR_H - 16;
  const mobile = window.innerWidth <= 640;
  const cols = resizable.length === 1 || mobile ? 1 : 2;
  const rows = Math.ceil(resizable.length / cols);
  const gap = 10;
  const cellW = mobile ? usableW : Math.max(280, Math.floor((usableW - gap * (cols + 1)) / cols));
  const cellH = Math.max(180, Math.floor((vh - gap * (rows + 1)) / rows));
  // Overlap rows on short screens so the last titlebar stays inside the desktop.
  const rowStep = Math.min(cellH + gap, Math.max(0, (vh - cellH) / Math.max(1, rows - 1)));

  resizable.forEach((rec, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    rec.shaded = false;
    rec.zoomed = false;
    rec.saved = null;
    rec.el.classList.remove('is-shaded');
    rec.x = Math.min(gap + c * (cellW + gap), Math.max(0, window.innerWidth - cellW));
    rec.y = gap + r * rowStep;
    rec.w = cellW;
    rec.h = cellH;
    applyWindowRect(rec);
    requestAnimationFrame(() => rec.syncScroll());
  });
}

/** Keep title bars reachable after a resize while respecting fixed accessory dimensions. */
export function fitWindows(windows: readonly WindowRecord[]): void {
  const vw = window.innerWidth;
  const vh = window.innerHeight - MENUBAR_H;
  for (const rec of windows) {
    if (rec.id === 'sound') {
      rec.w = defaultWindowSize('sound', vw, vh).w;
    } else if (rec.id !== 'calculator') {
      rec.w = vw <= 640 || rec.zoomed ? vw - 16 : Math.min(rec.w, vw - 16);
      rec.h = rec.zoomed ? vh - 16 : Math.min(rec.h, Math.max(180, vh - 16));
    }
    rec.x = clamp(rec.x, 0, Math.max(0, vw - rec.w));
    rec.y = clamp(rec.y, 0, Math.max(0, vh - (rec.shaded ? 32 : rec.h)));
    applyWindowRect(rec);
    rec.syncScroll();
  }
}
