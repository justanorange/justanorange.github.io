import { DESKTOP_ITEMS, isPageId } from '../../data/desktop';
import type { PageId } from '../../data/pages';
import { MENUBAR_H, snapToDevicePixel } from '../ui/geometry';
import type { Rect } from '../ui/motion';

export const stage = document.getElementById('desktop-stage')!;
export const iconsLayer = document.getElementById('desktop-icons')!;
export const soundBtn = document.querySelector<HTMLButtonElement>('#menu-sound');

export const iconEls = new Map<PageId, HTMLButtonElement>();
for (const el of Array.from(iconsLayer.querySelectorAll<HTMLButtonElement>('.desktop-icon'))) {
  const id = el.dataset.iconId;
  if (isPageId(id)) iconEls.set(id, el);
}

export let selectedIcon: PageId | null = null;

/** Resolve the ZoomRects origin for desktop icons and menu-only accessories. */
export function iconOriginRect(id: PageId): Rect {
  const el = iconEls.get(id);
  if (el) {
    const r = el.getBoundingClientRect();
    return { left: r.left + 20, top: r.top + 8, width: 48, height: 48 };
  }
  if (id === 'sound' && soundBtn) {
    const r = soundBtn.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  }
  if (id === 'calculator' || id === 'sound') {
    const appleBtn = document.querySelector<HTMLElement>('[data-menu="apple"] .menu-trigger');
    if (appleBtn) {
      const r = appleBtn.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    }
  }
  return { left: window.innerWidth / 2 - 24, top: window.innerHeight / 2 - 24, width: 48, height: 48 };
}

/** Use catalog order for compact grids and independent columns on wide desktops. */
export function layoutIcons(): void {
  const vw = window.innerWidth;
  const vh = window.innerHeight - MENUBAR_H;
  const colW = 104;
  const rowH = 84;
  const padTop = 12;
  const padEdge = 14;

  if (vw >= 640 && vh >= rowH * 5 + padTop) {
    const right = vw - padEdge - colW;
    const columns = { left: padEdge, inner: right - colW - 8, right };
    const rows = { left: 0, inner: 0, right: 0 };
    for (const { id, column, bottom } of DESKTOP_ITEMS) {
      const y = padTop + rows[column]++ * rowH;
      positionIcon(id, columns[column], bottom ? Math.max(y, vh - rowH - 8) : y);
    }
    return;
  }

  const cols = Math.max(2, Math.floor((vw - 16) / colW));
  const startX = Math.max(8, Math.floor((vw - cols * colW) / 2));
  DESKTOP_ITEMS.forEach((item, idx) => {
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    positionIcon(item.id, startX + c * colW, padTop + r * 86);
  });
}

/** Place an icon relative to the desktop below the menu bar. */
export function positionIcon(id: PageId, x: number, y: number): void {
  const el = iconEls.get(id);
  if (!el) return;
  el.style.left = `${snapToDevicePixel(x)}px`;
  el.style.top = `${snapToDevicePixel(y)}px`;
}

/** Keep keyboard selection independent of the frontmost window. */
export function selectIcon(id: PageId | null): void {
  selectedIcon = id;
  for (const [iconId, el] of iconEls) {
    el.classList.toggle('is-selected', iconId === id);
  }
}

/** Rank candidates by screen coordinates so navigation follows dragged icons. */
export function navigateDesktopIcons(dir: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'): void {
  const entries = Array.from(iconEls.entries()).map(([id, el]) => {
    const r = el.getBoundingClientRect();
    return { id, el, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  });
  if (entries.length === 0) return;

  const current = selectedIcon ? entries.find((e) => e.id === selectedIcon) : null;
  if (!current) {
    const first = entries[0];
    selectIcon(first.id);
    first.el.focus();
    return;
  }

  let best: (typeof entries)[number] | null = null;
  let bestScore = Infinity;

  for (const cand of entries) {
    if (cand.id === current.id) continue;
    const dx = cand.cx - current.cx;
    const dy = cand.cy - current.cy;
    let primary = 0;
    let perp = 0;
    if (dir === 'ArrowRight') {
      if (dx <= 12) continue;
      primary = dx;
      perp = Math.abs(dy);
    } else if (dir === 'ArrowLeft') {
      if (dx >= -12) continue;
      primary = -dx;
      perp = Math.abs(dy);
    } else if (dir === 'ArrowDown') {
      if (dy <= 12) continue;
      primary = dy;
      perp = Math.abs(dx);
    } else {
      if (dy >= -12) continue;
      primary = -dy;
      perp = Math.abs(dx);
    }
    const score = primary + perp * 2.4;
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  if (best) {
    selectIcon(best.id);
    best.el.focus();
  }
}
