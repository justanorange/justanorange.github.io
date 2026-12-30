export type Rect = { left: number; top: number; width: number; height: number };

/** Read the current preference at the start of each interaction. */
export const prefersReducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Interpolate viewport rectangles. Completion is synchronous with reduced motion. */
export function playZoomRects(from: Rect, to: Rect, onDone: () => void): void {
  if (prefersReducedMotion()) {
    onDone();
    return;
  }
  const steps = 4;
  const stepMs = 28;
  const nodes: HTMLDivElement[] = [];

  for (let i = 0; i < steps; i++) {
    window.setTimeout(() => {
      const t = (i + 1) / steps;
      const box = document.createElement('div');
      box.className = 's7-zoomrect';
      box.style.left = `${Math.round(from.left + (to.left - from.left) * t)}px`;
      box.style.top = `${Math.round(from.top + (to.top - from.top) * t)}px`;
      box.style.width = `${Math.round(from.width + (to.width - from.width) * t)}px`;
      box.style.height = `${Math.round(from.height + (to.height - from.height) * t)}px`;
      document.body.appendChild(box);
      nodes.push(box);
      if (nodes.length > 2) {
        nodes.shift()?.remove();
      }
    }, i * stepMs);
  }

  window.setTimeout(() => {
    for (const n of nodes) n.remove();
    onDone();
  }, steps * stepMs + 22);
}

/** Defer the command for press feedback and discard it if its button was removed. */
export function triggerButtonWithPress(btn: HTMLButtonElement, action: () => void): void {
  if (prefersReducedMotion()) {
    action();
    return;
  }
  btn.classList.add('is-pressed');
  window.setTimeout(() => {
    btn.classList.remove('is-pressed');
    if (btn.isConnected) action();
  }, 100);
}
