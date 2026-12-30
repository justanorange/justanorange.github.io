import { trackPointer } from './pointer';
import { clamp } from './geometry';
import { prefersReducedMotion } from './motion';

const scrollAnimRaf = new WeakMap<HTMLElement, number>();

/** Replace unfinished scrolling on this viewport. Reduced motion applies the delta immediately. */
export function smoothScrollBy(viewport: HTMLElement, deltaY: number, duration = 140): void {
  const prevRaf = scrollAnimRaf.get(viewport);
  if (prevRaf !== undefined) {
    cancelAnimationFrame(prevRaf);
    scrollAnimRaf.delete(viewport);
  }
  if (prefersReducedMotion() || duration <= 0) {
    viewport.scrollTop += deltaY;
    return;
  }
  const start = viewport.scrollTop;
  const target = clamp(start + deltaY, 0, Math.max(0, viewport.scrollHeight - viewport.clientHeight));
  const diff = target - start;
  if (Math.abs(diff) < 1) return;

  const t0 = performance.now();
  const tick = (now: number) => {
    const p = Math.min(1, (now - t0) / duration);
    const eased = 1 - Math.pow(1 - p, 2);
    viewport.scrollTop = start + diff * eased;
    if (p < 1) {
      scrollAnimRaf.set(viewport, requestAnimationFrame(tick));
    } else {
      scrollAnimRaf.delete(viewport);
    }
  };
  scrollAnimRaf.set(viewport, requestAnimationFrame(tick));
}

const ARROW_UP_SVG = `<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><polygon points="6,2.2 10.2,8.5 1.8,8.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.2" stroke-linejoin="miter"/></svg>`;
const ARROW_DOWN_SVG = `<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><polygon points="1.8,3.5 10.2,3.5 6,9.8" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.2" stroke-linejoin="miter"/></svg>`;

/** Bind a rail to one viewport. Destroy stops repeats and animation frames before detachment. */
export function createScrollbar(viewport: HTMLElement): {
  scrollbarEl: HTMLElement;
  sync: () => void;
  destroy: () => void;
} {
  const scrollbarEl = document.createElement('div');
  scrollbarEl.className = 's7-scrollbar';

  const upBtn = document.createElement('button');
  upBtn.type = 'button';
  upBtn.className = 's7-scroll-arrow s7-scroll-arrow--up';
  upBtn.setAttribute('aria-label', 'Scroll up');
  upBtn.innerHTML = ARROW_UP_SVG;

  const track = document.createElement('div');
  track.className = 's7-scroll-track';

  const thumb = document.createElement('div');
  thumb.className = 's7-scroll-thumb';
  thumb.innerHTML = '<span></span><span></span><span></span>';
  track.appendChild(thumb);

  const downBtn = document.createElement('button');
  downBtn.type = 'button';
  downBtn.className = 's7-scroll-arrow s7-scroll-arrow--down';
  downBtn.setAttribute('aria-label', 'Scroll down');
  downBtn.innerHTML = ARROW_DOWN_SVG;

  scrollbarEl.append(upBtn, track, downBtn);

  const sync = () => {
    const scrollH = viewport.scrollHeight;
    const viewH = viewport.clientHeight;
    const maxScroll = scrollH - viewH;
    if (maxScroll <= 1) {
      scrollbarEl.classList.add('is-disabled');
      return;
    }
    scrollbarEl.classList.remove('is-disabled');
    const trackH = track.clientHeight;
    if (trackH <= 0) return;
    const thumbH = clamp(Math.round((viewH / scrollH) * trackH), 24, trackH);
    const maxTravel = Math.max(0, trackH - thumbH);
    const frac = clamp(viewport.scrollTop / maxScroll, 0, 1);
    thumb.style.height = `${thumbH}px`;
    thumb.style.top = `${Math.round(maxTravel * frac)}px`;
  };

  viewport.addEventListener('scroll', sync, { passive: true });

  let stopRepeat: (() => void) | undefined;
  const wireArrow = (btn: HTMLButtonElement, dir: -1 | 1) => {
    btn.addEventListener('click', (e) => {
      if (e.detail === 0) smoothScrollBy(viewport, dir * 36, 100);
    });
    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      stopRepeat?.();
      btn.classList.add('is-pressed');
      btn.setPointerCapture(e.pointerId);
      smoothScrollBy(viewport, dir * 36, 100);

      let repeatRaf = 0;
      const holdTimer = window.setTimeout(() => {
        const step = () => {
          viewport.scrollTop += dir * 6;
          repeatRaf = requestAnimationFrame(step);
        };
        repeatRaf = requestAnimationFrame(step);
      }, 240);

      const stop = () => {
        window.clearTimeout(holdTimer);
        if (repeatRaf) cancelAnimationFrame(repeatRaf);
        btn.classList.remove('is-pressed');
        btn.removeEventListener('pointerup', stop);
        btn.removeEventListener('pointercancel', stop);
        btn.removeEventListener('lostpointercapture', stop);
        window.removeEventListener('blur', stop);
        stopRepeat = undefined;
      };
      stopRepeat = stop;
      window.addEventListener('blur', stop);
      btn.addEventListener('lostpointercapture', stop);
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointercancel', stop);
    });
  };
  wireArrow(upBtn, -1);
  wireArrow(downBtn, 1);

  track.addEventListener('pointerdown', (e) => {
    if (e.target instanceof Node && thumb.contains(e.target)) return;
    e.stopPropagation();
    const thumbRect = thumb.getBoundingClientRect();
    const page = Math.max(40, viewport.clientHeight - 28);
    if (e.clientY < thumbRect.top) smoothScrollBy(viewport, -page, 140);
    else if (e.clientY > thumbRect.bottom) smoothScrollBy(viewport, page, 140);
  });

  thumb.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (!e.isPrimary || e.button !== 0) return;
    thumb.classList.add('is-dragging');
    const startY = e.clientY;
    const startScroll = viewport.scrollTop;
    const trackH = track.clientHeight;
    const thumbH = thumb.offsetHeight;
    const maxTravel = Math.max(1, trackH - thumbH);
    const maxScroll = Math.max(0, viewport.scrollHeight - viewport.clientHeight);

    const onMove = (ev: PointerEvent) => {
      const dy = ev.clientY - startY;
      viewport.scrollTop = clamp(startScroll + (dy / maxTravel) * maxScroll, 0, maxScroll);
    };
    const onUp = () => {
      thumb.classList.remove('is-dragging');
    };
    trackPointer(thumb, e, onMove, onUp);
  });

  const destroy = () => {
    viewport.removeEventListener('scroll', sync);
    // Removing the window can detach the captured button before pointerup.
    stopRepeat?.();
    const raf = scrollAnimRaf.get(viewport);
    if (raf !== undefined) cancelAnimationFrame(raf);
    scrollAnimRaf.delete(viewport);
  };
  return { scrollbarEl, sync, destroy };
}
