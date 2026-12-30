import { layoutIcons } from './icons';
import { syncDevicePixelVars } from '../ui/geometry';
import { applyWindowRect, fitWindows } from '../windows/layout';
import { refreshPortraitCanvases, windows } from '../windows/manager';

// Re-snap window rects and re-dither portraits when moving across displays
// with different devicePixelRatio (e.g. 200% Retina <-> 125% Windows).
function watchDevicePixelRatio(): void {
  let mq: MediaQueryList | null = null;
  const attach = () => {
    const dpr = window.devicePixelRatio || 1;
    mq = window.matchMedia(`(resolution: ${dpr}dppx)`);
    mq.addEventListener?.(
      'change',
      () => {
        syncDevicePixelVars();
        layoutIcons();
        for (const rec of windows) applyWindowRect(rec);
        refreshPortraitCanvases();
        attach();
      },
      { once: true },
    );
  };
  attach();
}

/** Reflow after resizing and re-snap pixel geometry when the device scale changes. */
export function installViewport(): void {
  let resizeTimer: number | null = null;
  window.addEventListener('resize', () => {
    if (resizeTimer !== null) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resizeTimer = null;
      layoutIcons();
      fitWindows(windows);
      refreshPortraitCanvases();
    }, 80);
  });

  syncDevicePixelVars();
  layoutIcons();
  watchDevicePixelRatio();
}
