import { trackPointer } from '../ui/pointer';
import { MENUBAR_H, clamp } from '../ui/geometry';
import { showContextMenu } from '../ui/menus';
import { applyWindowRect, isFixedSize, setShaded, toggleZoom } from './layout';
import type { WindowRecord } from './types';

type FrameActions = {
  activate: () => void;
  close: () => void;
  closeAll: () => void;
  canCloseAll: () => boolean;
};

/** Capture drags on the title bar and grow box. Each gesture belongs to one pointer. */
export function bindWindowGestures(rec: WindowRecord, titlebar: HTMLElement, grow: HTMLElement | null, actions: FrameActions): void {
  const { el, id } = rec;
  const { activate, close, closeAll, canCloseAll } = actions;
  el.addEventListener('pointerdown', activate);
  el.addEventListener('focusin', activate);
  titlebar.querySelector('.s7-zoom')?.addEventListener('click', () => toggleZoom(rec));

  titlebar.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = rec.x;
    const origY = rec.y;
    el.classList.add('is-dragging');

    const onMove = (ev: PointerEvent) => {
      const maxX = Math.max(0, window.innerWidth - rec.w);
      const maxY = Math.max(0, window.innerHeight - MENUBAR_H - (rec.shaded ? 32 : rec.h));
      rec.x = clamp(origX + (ev.clientX - startX), 0, maxX);
      rec.y = clamp(origY + (ev.clientY - startY), 0, maxY);
      applyWindowRect(rec);
    };
    const onUp = () => {
      el.classList.remove('is-dragging');
    };
    trackPointer(titlebar, e, onMove, onUp);
  });

  const toggleShade = () => setShaded(rec, !rec.shaded);
  titlebar.addEventListener('dblclick', (event) => {
    if (event.target instanceof Element && event.target.closest('button')) return;
    toggleShade();
  });

  titlebar.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    activate();
    showContextMenu(e.clientX, e.clientY, [
      {
        kind: 'item',
        label: rec.shaded ? 'Unshade Window' : 'WindowShade',
        onSelect: toggleShade,
      },
      {
        kind: 'item',
        label: rec.zoomed ? 'Restore Size' : 'Zoom Window',
        disabled: isFixedSize(id),
        onSelect: () => toggleZoom(rec),
      },
      { kind: 'sep' },
      { kind: 'item', label: 'Close Window', onSelect: close },
      {
        kind: 'item',
        label: 'Close All',
        disabled: !canCloseAll(),
        onSelect: closeAll,
      },
    ]);
  });

  grow?.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    e.stopPropagation();
    activate();
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = rec.w;
    const origH = rec.h;
    el.classList.add('is-resizing');

    const onMove = (ev: PointerEvent) => {
      const maxW = Math.max(280, window.innerWidth - rec.x - 8);
      const maxH = Math.max(180, window.innerHeight - MENUBAR_H - rec.y - 8);
      rec.w = window.innerWidth <= 640 ? window.innerWidth - 16 : clamp(origW + (ev.clientX - startX), 280, maxW);
      rec.h = clamp(origH + (ev.clientY - startY), 180, maxH);
      rec.zoomed = false;
      rec.saved = null;
      applyWindowRect(rec);
      rec.syncScroll();
    };
    const onUp = () => {
      el.classList.remove('is-resizing');
    };
    trackPointer(grow, e, onMove, onUp);
  });
}
