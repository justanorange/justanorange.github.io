import { trackPointer } from '../ui/pointer';
import { DESKTOP_ITEMS, isPageId } from '../../data/desktop';
import { emptyTrash } from '../apps/trash';
import { startBoot } from './boot';
import { iconEls, iconsLayer, positionIcon, selectIcon, stage } from './icons';
import { pageEmbedUrl, toggleDesktopFullscreen } from './menu-bar';
import { canFullscreen, isFullscreen } from '../fullscreen';
import { showSystemAlert } from '../ui/alert';
import { MENUBAR_H, clamp } from '../ui/geometry';
import { closeAllMenus, showContextMenu, type CtxEntry } from '../ui/menus';
import { cleanUpDesktop, tileWindows } from '../windows/layout';
import { closeAllWindows, openBrowserAt, openWindow, windows } from '../windows/manager';

function overlaps(a: Element, b: Element): boolean {
  const first = a.getBoundingClientRect();
  const second = b.getBoundingClientRect();
  return first.left < second.right && first.right > second.left && first.top < second.bottom && first.bottom > second.top;
}

/** Distinguish single clicks from drags and restore the original position on cancellation. */
export function installIconInteractions(): void {
  for (const [id, el] of iconEls) {
    el.addEventListener('focus', () => selectIcon(id));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        closeAllMenus();
        selectIcon(id);
        openWindow(id, true);
      }
    });
    el.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      e.stopPropagation();
      closeAllMenus();
      selectIcon(id);
      el.classList.add('is-pressing');

      const startX = e.clientX;
      const startY = e.clientY;
      const origLeft = parseFloat(el.style.left) || 0;
      const origTop = parseFloat(el.style.top) || 0;
      let moved = false;

      const onMove = (ev: PointerEvent) => {
        if (!moved && (Math.abs(ev.clientX - startX) > 5 || Math.abs(ev.clientY - startY) > 5)) {
          moved = true;
          el.classList.remove('is-pressing');
        }
        if (!moved) return;
        const nx = clamp(origLeft + (ev.clientX - startX), 4, Math.max(4, window.innerWidth - 104));
        const ny = clamp(origTop + (ev.clientY - startY), 4, Math.max(4, window.innerHeight - MENUBAR_H - 86));
        el.style.left = `${nx}px`;
        el.style.top = `${ny}px`;

        if (id !== 'trash') {
          const trashEl = iconEls.get('trash');
          if (trashEl) trashEl.classList.toggle('is-drop-target', overlaps(el, trashEl));
        }
      };

      const onUp = (ev: PointerEvent) => {
        el.classList.remove('is-pressing');
        const trashEl = iconEls.get('trash');
        trashEl?.classList.remove('is-drop-target');

        if (ev.type !== 'pointerup') {
          positionIcon(id, origLeft, origTop);
          return;
        }
        if (!moved) {
          openWindow(id, true);
          return;
        }

        if (id !== 'trash' && trashEl && overlaps(el, trashEl)) {
          positionIcon(id, origLeft, origTop);
          const label = DESKTOP_ITEMS.find((i) => i.id === id)?.label ?? id;
          showSystemAlert(`The item "${label}" could not be put in the Trash.`);
        }
      };

      trackPointer(el, e, onMove, onUp);
    });
  }

  stage.addEventListener('pointerdown', (e) => {
    if (e.target === stage || e.target === iconsLayer) {
      closeAllMenus();
      selectIcon(null);
    }
  });
}

/** Preserve native copy and link actions inside application content. */
export function installDesktopContextMenu(): void {
  // Contextual menu (classic Mac OS 8 style) on desktop & desktop icons
  stage.addEventListener('contextmenu', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;

    // Keep native context menu inside window body / text inputs so users can copy text & links
    if (target.closest('.s7-window-body, .s7-browser, .s7-photo-viewer, .menubar')) {
      return;
    }

    const iconEl = target.closest<HTMLButtonElement>('.desktop-icon');
    if (iconEl) {
      e.preventDefault();
      const id = iconEl.dataset.iconId;
      if (!isPageId(id)) return;
      selectIcon(id);
      const items: CtxEntry[] = [{ kind: 'item', label: 'Open', onSelect: () => openWindow(id, true) }];
      const embedUrl = pageEmbedUrl(id);
      if (embedUrl) {
        items.push({
          kind: 'item',
          label: 'Open in Web',
          onSelect: () => openBrowserAt(embedUrl),
        });
      }
      if (id === 'trash') {
        items.push({ kind: 'item', label: 'Empty Trash...', onSelect: emptyTrash });
      }
      items.push({ kind: 'sep' }, { kind: 'item', label: 'Clean Up Desktop', onSelect: () => cleanUpDesktop(windows) });
      showContextMenu(e.clientX, e.clientY, items);
      return;
    }

    if (target === stage || target === iconsLayer) {
      e.preventDefault();
      showContextMenu(e.clientX, e.clientY, [
        { kind: 'item', label: 'Clean Up Desktop', onSelect: () => cleanUpDesktop(windows) },
        { kind: 'item', label: 'Tile Open Windows', disabled: windows.length === 0, onSelect: () => tileWindows(windows) },
        { kind: 'sep' },
        { kind: 'item', label: 'Calculator', onSelect: () => openWindow('calculator', true) },
        { kind: 'item', label: 'Display', onSelect: () => openWindow('display', true) },
        { kind: 'item', label: 'Sound', onSelect: () => openWindow('sound', true) },
        { kind: 'item', label: 'Screen Saver', onSelect: () => openWindow('screensaver') },
        { kind: 'item', label: 'Web', onSelect: () => openWindow('browser', true) },
        ...(canFullscreen()
          ? [
              { kind: 'sep' as const },
              {
                kind: 'item' as const,
                label: isFullscreen() ? 'Exit Full Screen' : 'Full Screen',
                immediate: true,
                onSelect: () => toggleDesktopFullscreen(),
              },
            ]
          : []),
        { kind: 'sep' },
        {
          kind: 'item',
          label: 'Restart',
          onSelect: () => {
            closeAllWindows();
            startBoot();
          },
        },
      ]);
    }
  });
}
