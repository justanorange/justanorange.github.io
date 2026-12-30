import type { PageId } from '../../data/pages';
import { PALETTE_PRESETS } from '../../data/palettes';
import { iconOriginRect } from '../desktop/icons';
import { palette } from '../display/palette';
import { syncDisplayWindow } from '../display/panel';
import { browserHashForUrl } from '../macweb/urls';
import { createScreensaver } from '../screensaver';
import { isDarkHex } from '../ui/colors';
import { MENUBAR_H } from '../ui/geometry';
import { closeAllMenus } from '../ui/menus';
import { playZoomRects } from '../ui/motion';
import { mountContent } from './content';
import { buildFrame } from './frame';
import { bindWindowGestures } from './gestures';
import { applyWindowRect, initialBounds, setShaded } from './layout';
import type { WindowRecord } from './types';

const windowsLayer = document.getElementById('windows-layer')!;

// One static Astro document owns the window stack, palette and audio context.
const stack: WindowRecord[] = [];
export const windows: readonly WindowRecord[] = stack;
export let activeId: PageId | null = null;
let zCounter = 10;

// Independent launches may overlap. For the same application only the newest request can mount.
const pendingOpens = new Map<PageId, symbol>();

/** Prevent an earlier animation from replacing a newer history destination. */
export function invalidatePendingOpens(): void {
  pendingOpens.clear();
}

const screensaver = createScreensaver(() => {
  const preset = PALETTE_PRESETS.find((p) => p.id === palette.id);
  return {
    label: preset?.label ?? 'Custom',
    bg: palette.desktop,
    ink: palette.ink,
    isDark: isDarkHex(palette.surface),
  };
});

/** Redraw only mounted windows that own a portrait. */
export function refreshPortraitCanvases(): void {
  for (const win of windows) win.refreshPortrait?.();
}

function syncHash(push = false): void {
  try {
    let target: string;
    let state: { macweb: true; url: string; index: number } | null = null;
    if (activeId === 'browser') {
      const browser = windows.find((w) => w.id === 'browser')?.browser;
      if (!browser) return;
      const url = browser.getUrl();
      target = browserHashForUrl(url);
      state = { macweb: true, url, index: browser.getHistoryIndex() };
    } else if (activeId) {
      target = `#${activeId}`;
    } else {
      target = window.location.pathname + window.location.search;
    }
    const current = window.location.hash || window.location.pathname + window.location.search;
    if (current !== target) {
      if (push) window.history.pushState(state, '', target);
      else window.history.replaceState(state, '', target);
    } else if (state && window.history.state?.index !== state.index) {
      window.history.replaceState(state, '', target);
    }
  } catch { /* Embedded documents may restrict history writes. */ }
}

/** Raise the window without reordering the application menu and synchronize the address bar. */
export function setActiveWindow(id: PageId | null, pushHistory = false): void {
  activeId = id;
  for (const w of windows) {
    const isAct = w.id === id;
    w.el.classList.toggle('is-active', isAct);
    if (isAct) {
      zCounter += 1;
      w.el.style.zIndex = String(zCounter);
      w.syncScroll();
    }
  }
  syncHash(pushHistory);
}

/** Reuse the MacWeb window and record the destination in its local history. */
export function openBrowserAt(url: string): void {
  openWindow('browser', true, url);
}

/** Reflect changes from the system media query in any open Display panel. */
export function syncDisplay(): void {
  syncDisplayWindow(windows.find((win) => win.id === 'display'));
}

/** Close a snapshot because each close removes a record from the live stack. */
export function closeAllWindows(): void {
  invalidatePendingOpens();
  for (const win of [...windows]) closeWindow(win.id, false);
}

/** Reuse a window or mount after ZoomRects. History restores skip the push. */
export function openWindow(id: PageId, animate = true, browserUrl?: string, pushHistory = id === 'browser'): void {
  closeAllMenus();
  if (id === 'screensaver') {
    screensaver.open();
    return;
  }
  const existing = windows.find((w) => w.id === id);
  if (existing) {
    setShaded(existing, false);
    setActiveWindow(id);
    if (id === 'browser' && browserUrl && existing.browser) {
      existing.browser.navigate(browserUrl);
    }
    if (id === 'display') syncDisplay();
    requestAnimationFrame(() => existing.syncScroll());
    return;
  }

  const request = Symbol(id);
  pendingOpens.set(id, request);
  const { x, y, w, h } = initialBounds(id, windows.length);
  const mountWindow = () => {
    if (pendingOpens.get(id) !== request) return;
    pendingOpens.delete(id);
    const { el, titlebar } = buildFrame(id, closeWindow);
    const { content, grow } = mountContent(id, el, {
      actions: { openWindow, closeWindow, openBrowserAt },
      browserUrl,
      syncHash,
    });
    const rec: WindowRecord = {
      ...content, id, el, x, y, w, h,
      shaded: false, zoomed: false, saved: null,
    };
    applyWindowRect(rec);
    bindWindowGestures(rec, titlebar, grow, {
      activate: () => {
        if (activeId !== id && el.isConnected) setActiveWindow(id);
      },
      close: () => closeWindow(id),
      closeAll: closeAllWindows,
      canCloseAll: () => windows.length > 1,
    });

    windowsLayer.appendChild(el);
    stack.push(rec);
    rec.refreshPortrait?.();
    setActiveWindow(id, pushHistory);
    if (id === 'display') syncDisplay();
    requestAnimationFrame(() => rec.syncScroll());
  };

  if (animate) {
    playZoomRects(iconOriginRect(id), { left: x, top: y + MENUBAR_H, width: w, height: h }, mountWindow);
  } else {
    mountWindow();
  }
}

/** Release observers, timers and application controllers before removing the window. */
export function closeWindow(id: PageId, animate = true): void {
  pendingOpens.delete(id);
  const idx = windows.findIndex((w) => w.id === id);
  if (idx === -1) return;
  const [removed] = stack.splice(idx, 1);
  const rect = removed.el.getBoundingClientRect();
  removed.resizeObserver?.disconnect();
  removed.destroyScrollbar?.();
  removed.browser?.destroy();
  removed.calculator?.destroy();
  removed.el.remove();
  // The app menu keeps creation order, which can differ from the visible stack.
  const top = windows.reduce<WindowRecord | null>((front, win) => {
    return !front || Number(win.el.style.zIndex) > Number(front.el.style.zIndex) ? win : front;
  }, null);
  setActiveWindow(top?.id ?? null);

  if (animate) {
    playZoomRects(
      { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      iconOriginRect(id),
      () => {},
    );
  }
}
