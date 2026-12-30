import { MENUBAR_H, clamp } from './geometry';
import { prefersReducedMotion } from './motion';

export let openMenu: string | null = null;
export let contextMenuEl: HTMLDivElement | null = null;
export let menuBlinkTimer: number | null = null;

function closeContextMenu(): void {
  if (contextMenuEl) {
    contextMenuEl.remove();
    contextMenuEl = null;
  }
}

/** Dismiss both menu kinds and cancel commands still awaiting selection feedback. */
export function closeAllMenus(): void {
  openMenu = null;
  if (menuBlinkTimer !== null) {
    window.clearTimeout(menuBlinkTimer);
    menuBlinkTimer = null;
    document.querySelector('.menu-item.is-blinking')?.classList.remove('is-blinking');
  }
  closeContextMenu();
  for (const wrap of Array.from(document.querySelectorAll<HTMLElement>('.menu-wrap'))) {
    wrap.querySelector('.menu-trigger')?.classList.remove('is-open');
    wrap.querySelector('.menu-trigger')?.setAttribute('aria-expanded', 'false');
    const dd = wrap.querySelector<HTMLElement>('.menu-dropdown');
    if (dd) dd.hidden = true;
  }
}

export type CtxEntry =
  | { kind: 'sep' }
  | { kind: 'item'; label: string; disabled?: boolean; immediate?: boolean; onSelect: () => void };

/** Position the menu in viewport coordinates below the menu bar. */
export function showContextMenu(clientX: number, clientY: number, entries: CtxEntry[]): void {
  closeAllMenus();
  const menu = document.createElement('div');
  menu.className = 'menu-dropdown s7-context-menu';
  menu.setAttribute('role', 'menu');

  for (const entry of entries) {
    if (entry.kind === 'sep') {
      const hr = document.createElement('hr');
      hr.className = 'menu-sep';
      menu.appendChild(hr);
      continue;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'menu-item';
    btn.setAttribute('role', 'menuitem');
    btn.textContent = entry.label;
    if (entry.disabled) btn.disabled = true;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (entry.immediate) {
        closeAllMenus();
        entry.onSelect();
      } else {
        blinkMenuItemAndRun(btn, entry.onSelect);
      }
    });
    menu.appendChild(btn);
  }

  document.body.appendChild(menu);
  contextMenuEl = menu;

  const rect = menu.getBoundingClientRect();
  const left = clamp(clientX, 6, Math.max(6, window.innerWidth - rect.width - 6));
  const top = clamp(clientY, MENUBAR_H + 4, Math.max(MENUBAR_H + 4, window.innerHeight - rect.height - 6));
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

/** Run one command after selection feedback. Gesture-sensitive actions bypass the delay. */
export function blinkMenuItemAndRun(itemEl: HTMLButtonElement, fn: () => void): void {
  if (menuBlinkTimer !== null) return;
  if (prefersReducedMotion()) {
    closeAllMenus();
    fn();
    return;
  }
  itemEl.classList.add('is-blinking');
  menuBlinkTimer = window.setTimeout(() => {
    closeAllMenus();
    fn();
  }, 185);
}

/** Retire the previous dropdown and pending action before switching menus. */
export function setOpenMenu(name: string): void {
  closeAllMenus();
  openMenu = name;
}

/** Observe outside presses in capture so draggable controls cannot swallow them. */
export function installMenuDismissal(): void {
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target instanceof Element)) return;
    if (contextMenuEl && !contextMenuEl.contains(e.target)) closeAllMenus();
    if (openMenu && !e.target.closest('.menu-wrap')) closeAllMenus();
  }, true);
}
