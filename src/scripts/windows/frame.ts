import { PAGES, type PageId } from '../../data/pages';
import { prefersReducedMotion } from '../ui/motion';
import { isFixedSize } from './layout';
import type { WindowActions } from './types';

/** Use the same accessible name for the frame and its window switcher entry. */
export function windowTitle(id: PageId): string {
  if (id === 'display') return 'Display';
  if (id === 'browser') return 'Web 1.0';
  if (id === 'screensaver') return 'Screen Saver';
  if (id === 'photo') return 'photo.jpg';
  if (id === 'calculator') return 'Calculator';
  if (id === 'sound') return 'Sound';
  return PAGES[id].title;
}

/** Create title-bar controls and metadata, leaving application content to the caller. */
export function buildFrame(
  id: Exclude<PageId, 'screensaver'>,
  closeWindow: WindowActions['closeWindow'],
): { el: HTMLElement; titlebar: HTMLElement } {
  const title = windowTitle(id);
  const metaText = id === 'display' ? 'Control Panel' : id in PAGES ? PAGES[id as keyof typeof PAGES].meta : null;
  const el = document.createElement('section');
  el.className = 's7-window';
  if (id === 'browser' || id === 'photo' || isFixedSize(id)) el.classList.add('s7-window--' + id);
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', title);

  const titlebar = document.createElement('div');
  titlebar.className = 's7-titlebar';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 's7-win-btn s7-close';
  closeBtn.setAttribute('aria-label', `Close ${title}`);
  closeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  closeBtn.addEventListener('click', () => {
    if (prefersReducedMotion()) {
      closeWindow(id, false);
      return;
    }
    closeBtn.classList.add('is-bursting');
    window.setTimeout(() => {
      closeBtn.classList.remove('is-bursting');
      if (el.isConnected) closeWindow(id, true);
    }, 75);
  });

  const titleSpan = document.createElement('span');
  titleSpan.className = 's7-title';
  titleSpan.textContent = title;

  if (isFixedSize(id)) {
    titlebar.append(closeBtn, titleSpan);
  } else {
    const zoomBtn = document.createElement('button');
    zoomBtn.type = 'button';
    zoomBtn.className = 's7-win-btn s7-zoom';
    zoomBtn.setAttribute('aria-label', `Zoom ${title}`);
    zoomBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    titlebar.append(closeBtn, titleSpan, zoomBtn);
  }
  el.appendChild(titlebar);

  if (metaText) {
    const meta = document.createElement('div');
    meta.className = 's7-window-meta';
    meta.textContent = metaText;
    el.appendChild(meta);
  }
  return { el, titlebar };
}
