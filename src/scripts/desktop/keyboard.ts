import { bootSplash, finishBoot } from './boot';
import { navigateDesktopIcons, selectedIcon } from './icons';
import { activeAlertEl, closeSystemAlert } from '../ui/alert';
import { closeAllMenus, contextMenuEl, openMenu } from '../ui/menus';
import { triggerButtonWithPress } from '../ui/motion';
import { activeId, closeWindow, openWindow, windows } from '../windows/manager';

/** Route shortcuts after focused controls, giving alerts and menus priority over windows. */
export function installKeyboard(): void {
  window.addEventListener('keydown', (e) => {
    if (!bootSplash.hidden) {
      finishBoot();
      return;
    }
    if (e.defaultPrevented) return;
    if (e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLInputElement && e.key !== 'Escape')) {
      return;
    }
    if (activeAlertEl) {
      if (e.key === 'Tab') {
        e.preventDefault();
        activeAlertEl.querySelector<HTMLButtonElement>('.s7-btn-default')?.focus();
        return;
      }
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        const okBtn = activeAlertEl.querySelector<HTMLButtonElement>('.s7-btn-default');
        if (okBtn) triggerButtonWithPress(okBtn, closeSystemAlert);
        else closeSystemAlert();
      }
      return;
    }
    if ((openMenu || contextMenuEl) && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const menuEl =
        contextMenuEl ??
        document.querySelector<HTMLElement>(`.menu-wrap[data-menu="${openMenu}"] .menu-dropdown`);
      if (menuEl) {
        const items = Array.from(menuEl.querySelectorAll<HTMLButtonElement>('.menu-item:not(:disabled):not([hidden])'));
        if (items.length > 0) {
          e.preventDefault();
          const curIdx = items.findIndex((item) => item === document.activeElement);
          const dir = e.key === 'ArrowDown' ? 1 : -1;
          const nextIdx = curIdx === -1 ? (dir === 1 ? 0 : items.length - 1) : (curIdx + dir + items.length) % items.length;
          items[nextIdx].focus();
        }
      }
      return;
    }
    if (
      !openMenu &&
      !contextMenuEl &&
      (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
      (!activeId || (document.activeElement instanceof HTMLElement && document.activeElement.classList.contains('desktop-icon')))
    ) {
      e.preventDefault();
      navigateDesktopIcons(e.key);
      return;
    }
    if (activeId === 'calculator' && !openMenu && !contextMenuEl) {
      const calcWin = windows.find((w) => w.id === 'calculator');
      if (!calcWin?.shaded && calcWin?.calculator?.handleKeyDown(e)) return;
    }
    if (e.key === 'Escape') {
      if (openMenu || contextMenuEl) {
        closeAllMenus();
        return;
      }
      if (activeId) closeWindow(activeId, true);
      return;
    }
    if (e.key === 'Enter') {
      const focused = document.activeElement;
      if (focused instanceof HTMLButtonElement || focused instanceof HTMLAnchorElement) {
        // Let native button/link activation run when user navigated there via Tab
        return;
      }
      if (activeId) {
        const win = windows.find((w) => w.id === activeId);
        const defaultBtn = win?.el.querySelector<HTMLButtonElement>('button.s7-btn-default');
        if (defaultBtn && !win?.shaded) {
          e.preventDefault();
          defaultBtn.click();
          return;
        }
      }
      if (selectedIcon && !activeId) {
        e.preventDefault();
        openWindow(selectedIcon, true);
      }
    }
  });
}
