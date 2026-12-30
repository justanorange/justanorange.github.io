import { isPageId } from '../../data/desktop';
import { PAGES, type PageId } from '../../data/pages';
import { emptyTrash } from '../apps/trash';
import { startBoot } from './boot';
import { selectedIcon } from './icons';
import { canFullscreen, isFullscreen, setFullscreen } from '../fullscreen';
import { showSystemAlert } from '../ui/alert';
import { blinkMenuItemAndRun, closeAllMenus, menuBlinkTimer, openMenu, setOpenMenu } from '../ui/menus';
import { windowTitle } from '../windows/frame';
import { cleanUpDesktop, tileWindows } from '../windows/layout';
import {
  activeId,
  closeAllWindows,
  closeWindow,
  openBrowserAt,
  openWindow,
  windows,
} from '../windows/manager';

const appMenuDropdown = document.getElementById('appmenu-dropdown')!;

const CHECK_SVG = `<svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">
  <path d="M0 4h2v1h1v1h1V4h1V3h1V2h1V1h1V0h2v1H9v1H8v1H7v2H6v2H5v2H3V8H2V7H1V6H0z"/>
</svg>`;

/** Request the change inside the original gesture and report refusal in a system alert. */
export function toggleDesktopFullscreen(): void {
  if (!canFullscreen()) return;
  setFullscreen(!isFullscreen()).catch(() => showSystemAlert('Full Screen is unavailable in this browser.'));
}

/** Return a project destination or null for pages without a preview. */
export function pageEmbedUrl(id: PageId | null): string | null {
  if (!id || !(id in PAGES)) return null;
  return PAGES[id as keyof typeof PAGES].embedUrl ?? null;
}

function showMenu(name: string): void {
  setOpenMenu(name);
  const wrap = document.querySelector<HTMLElement>(`.menu-wrap[data-menu="${name}"]`);
  if (!wrap) return;
  if (name === 'file') {
    const closeWinBtn = wrap.querySelector<HTMLButtonElement>('[data-action="close-window"]');
    const closeAllBtn = wrap.querySelector<HTMLButtonElement>('[data-action="close-all"]');
    const previewBtn = wrap.querySelector<HTMLButtonElement>('[data-action="preview-active"]');
    if (closeWinBtn) closeWinBtn.disabled = windows.length === 0;
    if (closeAllBtn) closeAllBtn.disabled = windows.length === 0;
    if (previewBtn) previewBtn.disabled = !pageEmbedUrl(activeId);
  }
  if (name === 'view') {
    const tileBtn = wrap.querySelector<HTMLButtonElement>('[data-action="tile-windows"]');
    if (tileBtn) tileBtn.disabled = windows.length === 0;
  }
  if (name === 'view' || name === 'apple') {
    const supported = canFullscreen();
    for (const el of Array.from(wrap.querySelectorAll<HTMLElement>('[data-fullscreen-only]'))) {
      el.hidden = !supported;
    }
    const fsMenuBtn = wrap.querySelector<HTMLButtonElement>('[data-action="fullscreen"]');
    if (fsMenuBtn) fsMenuBtn.textContent = isFullscreen() ? 'Exit Full Screen' : 'Full Screen';
  }
  if (name === 'appmenu') updateAppMenu();
  wrap.querySelector('.menu-trigger')?.classList.add('is-open');
  wrap.querySelector('.menu-trigger')?.setAttribute('aria-expanded', 'true');
  const dd = wrap.querySelector<HTMLElement>('.menu-dropdown');
  if (dd) dd.hidden = false;
}

function updateAppMenu(): void {
  appMenuDropdown.innerHTML = '';
  if (windows.length === 0) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'menu-item';
    btn.disabled = true;
    btn.textContent = 'Finder';
    appMenuDropdown.appendChild(btn);
    return;
  }
  for (const { id } of windows) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'menu-item';
    btn.setAttribute('role', 'menuitem');
    const check = document.createElement('span');
    check.className = 'menu-item-check';
    if (id === activeId) check.innerHTML = CHECK_SVG;
    const label = document.createElement('span');
    label.textContent = windowTitle(id);
    btn.classList.add('menu-item--checkable');
    btn.append(check, label);
    btn.addEventListener('click', () => {
      blinkMenuItemAndRun(btn, () => {
        openWindow(id);
      });
    });
    appMenuDropdown.appendChild(btn);
  }
}

/** Bind static commands once and populate the window switcher each time it opens. */
export function installMenuBar(): void {
  for (const wrap of Array.from(document.querySelectorAll<HTMLElement>('.menu-wrap'))) {
    const name = wrap.dataset.menu!;
    const trigger = wrap.querySelector<HTMLButtonElement>('.menu-trigger')!;
    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      if (menuBlinkTimer !== null) return;
      if (openMenu === name) closeAllMenus();
      else showMenu(name);
    });
    trigger.addEventListener('pointerenter', () => {
      if (openMenu && menuBlinkTimer === null && openMenu !== name) showMenu(name);
    });
  }

  for (const item of Array.from(document.querySelectorAll<HTMLButtonElement>('.menu-item[data-action]'))) {
    item.addEventListener('click', () => {
      const action = item.dataset.action;
      const pageArg = item.dataset.page;
      if (action === 'fullscreen') {
        closeAllMenus();
        toggleDesktopFullscreen();
        return;
      }
      blinkMenuItemAndRun(item, () => {
        switch (action) {
          case 'calculator':
          case 'sound':
          case 'display':
          case 'browser':
          case 'screensaver':
            openWindow(action);
            break;
          case 'open-page':
            if (isPageId(pageArg)) openWindow(pageArg);
            break;
          case 'open-selected':
            openWindow(selectedIcon ?? 'about');
            break;
          case 'preview-active': {
            const url = pageEmbedUrl(activeId);
            if (url) openBrowserAt(url);
            break;
          }
          case 'close-window':
            if (activeId) closeWindow(activeId);
            break;
          case 'close-all':
            closeAllWindows();
            break;
          case 'clean-up':
            cleanUpDesktop(windows);
            break;
          case 'tile-windows':
            tileWindows(windows);
            break;
          case 'empty-trash':
            emptyTrash();
            break;
          case 'restart':
            closeAllWindows();
            startBoot();
            break;
        }
      });
    });
  }
}
