import { canFullscreen, isFullscreen, setFullscreen } from './fullscreen';
import { BitFB } from './screensaver/framebuffer';
import { FastLcdBlitter, LCD_PITCH } from './screensaver/lcd';
import {
  ALL_PALETTES,
  LIGHT_PALETTES,
  buildThemePalettes,
  type SaverPalette,
  type ThemeSnapshot,
} from './screensaver/palettes';
import { SHOTS, nextShuffledBag } from './screensaver/scenes';

const SCENE_W = 280;
const SCENE_H = 200;
const SHOT_DURATION = 9.5;
const FADE_SEC = 1.2;

export type ScreensaverController = {
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
};

/** Allocate canvases on open and release them and global handlers on close. */
export function createScreensaver(getTheme: () => ThemeSnapshot): ScreensaverController {
  let overlay: HTMLDivElement | null = null;
  let stageEl: HTMLDivElement | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let fb: BitFB | null = null;
  let blitter: FastLcdBlitter | null = null;
  let hintEl: HTMLDivElement | null = null;
  let hintTimer: number | null = null;
  let enteredFullscreenBySaver = false;
  let rafId = 0;
  let lastTs = 0;
  let shotElapsed = 0;
  let shotPalettes: SaverPalette[] = LIGHT_PALETTES;
  let paletteIdx = 0;
  let manualPalette = false;
  let bag: number[] = [];
  let currentShot = 0;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isReduced = () => motion.matches;

  const toggleFullscreen = () => {
    if (!canFullscreen()) return;
    const owner = overlay;
    const enter = !isFullscreen();
    enteredFullscreenBySaver = enter;
    setFullscreen(enter).then(() => {
      // The user can dismiss the saver while the browser is entering full screen.
      if (enter && !overlay && isFullscreen()) return setFullscreen(false);
    }).catch(() => {
      if (owner !== overlay) return;
      enteredFullscreenBySaver = false;
      showHint('Full Screen is unavailable in this browser.');
    });
  };

  const activePalette = (): SaverPalette => {
    const list = manualPalette ? ALL_PALETTES : shotPalettes;
    return list[paletteIdx % list.length];
  };

  const showHint = (text: string, durationMs = 2600) => {
    if (!hintEl) return;
    hintEl.textContent = text;
    hintEl.classList.add('is-visible');
    if (hintTimer !== null) window.clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => {
      hintTimer = null;
      hintEl?.classList.remove('is-visible');
    }, durationMs);
  };

  const syncBackdrop = () => {
    if (overlay) overlay.style.background = activePalette().bg;
  };

  const drawCurrentShot = () => {
    if (!fb || !ctx || !blitter) return;
    SHOTS[currentShot].draw(fb, new Date());
    blitter.blit(fb, ctx, activePalette());
  };

  const advanceShot = () => {
    if (bag.length === 0) bag = nextShuffledBag(currentShot);
    currentShot = bag.shift()!;
    shotElapsed = 0;
    if (!manualPalette && shotPalettes.length > 1) {
      paletteIdx = (paletteIdx + 1) % shotPalettes.length;
      syncBackdrop();
    }
    drawCurrentShot();
  };

  const applyTransformAndOpacity = () => {
    if (!stageEl) return;
    const shot = SHOTS[currentShot];
    const frac = isReduced() ? 0.5 : Math.min(1, shotElapsed / SHOT_DURATION);

    let opacity = 1;
    if (!isReduced()) {
      if (shotElapsed < FADE_SEC) opacity = shotElapsed / FADE_SEC;
      else if (shotElapsed > SHOT_DURATION - FADE_SEC) {
        opacity = Math.max(0, (SHOT_DURATION - shotElapsed) / FADE_SEC);
      }
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const baseScale = Math.max(0.35, Math.min(1.35, Math.hypot(vw, vh) / Math.hypot(1280, 800)));
    const tx = (shot.fromX + (shot.toX - shot.fromX) * frac) * baseScale;
    const ty = (shot.fromY + (shot.toY - shot.fromY) * frac) * baseScale;

    // Ensure the rotated 2800x2000 LCD canvas (rotateX 26deg, rotateZ 24deg)
    // always covers the full viewport across the entire glide on any aspect ratio.
    const maxTx = Math.max(Math.abs(shot.fromX), Math.abs(shot.toX)) * baseScale;
    const maxTy = Math.max(Math.abs(shot.fromY), Math.abs(shot.toY)) * baseScale;
    const coverW = (0.914 * (vw + 2 * maxTx) + 0.452 * (vh + 2 * maxTy)) / 2800;
    const coverH = (0.407 * (vw + 2 * maxTx) + 1.016 * (vh + 2 * maxTy)) / 2000;
    const minCover = Math.max(coverW, coverH) * 1.03;
    const vwScale = Math.max(minCover, baseScale * shot.scale);

    stageEl.style.opacity = opacity.toFixed(3);
    stageEl.style.transform =
      `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${vwScale.toFixed(3)}) rotateX(26deg) rotateZ(24deg)`;
  };

  const loop = (ts: number) => {
    rafId = 0;
    if (!overlay) return;
    const dt = lastTs > 0 ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
    lastTs = ts;
    shotElapsed += dt;

    if (shotElapsed >= SHOT_DURATION) {
      if (stageEl) stageEl.style.opacity = '0';
      advanceShot();
    }
    applyTransformAndOpacity();
    if (!isReduced()) rafId = requestAnimationFrame(loop);
  };

  const onMotionChange = () => {
    if (rafId) cancelAnimationFrame(rafId);
    lastTs = 0;
    rafId = isReduced() ? 0 : requestAnimationFrame(loop);
    applyTransformAndOpacity();
  };

  const cyclePalette = (dir: 1 | -1 = 1, viaTouch = false) => {
    if (!manualPalette) {
      const cur = activePalette();
      const idx = ALL_PALETTES.findIndex((p) => p.label === cur.label);
      manualPalette = true;
      const start = idx < 0 && dir < 0 ? 0 : idx;
      paletteIdx = (start + dir + ALL_PALETTES.length) % ALL_PALETTES.length;
    } else {
      paletteIdx = (paletteIdx + dir + ALL_PALETTES.length) % ALL_PALETTES.length;
    }
    syncBackdrop();
    drawCurrentShot();
    if (viaTouch) {
      showHint(`Palette: ${activePalette().label} (swipe for next, tap to return)`);
    } else {
      const fsPart = canFullscreen() ? ', F for full screen' : '';
      showHint(`Palette: ${activePalette().label} (Space to cycle${fsPart}, Click or Esc to exit)`);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!overlay) return;
    e.preventDefault();
    e.stopPropagation();
    const noMod = !e.metaKey && !e.ctrlKey && !e.altKey;
    if (noMod && (e.code === 'Space' || e.code === 'KeyC' || e.key === ' ' || e.key.toLowerCase() === 'c')) {
      cyclePalette(1, false);
      return;
    }
    if (noMod && (e.code === 'KeyF' || e.key.toLowerCase() === 'f') && canFullscreen()) {
      toggleFullscreen();
      return;
    }
    close();
  };

  const onResize = () => {
    applyTransformAndOpacity();
  };

  const onFullscreenChange = () => {
    if (!isFullscreen()) enteredFullscreenBySaver = false;
    applyTransformAndOpacity();
    showHint(isFullscreen() ? 'Full Screen (press F to exit)' : 'Windowed (press F for full screen)');
  };

  const open = () => {
    if (overlay) return;
    enteredFullscreenBySaver = false;
    overlay = document.createElement('div');
    overlay.className = 's7-screensaver';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Macintosh Isometric LCD Screen Saver');

    stageEl = document.createElement('div');
    stageEl.className = 's7-screensaver-stage';

    canvas = document.createElement('canvas');
    canvas.className = 's7-screensaver-canvas';
    canvas.width = SCENE_W * LCD_PITCH;
    canvas.height = SCENE_H * LCD_PITCH;
    ctx = canvas.getContext('2d');
    fb = new BitFB(SCENE_W, SCENE_H);
    blitter = new FastLcdBlitter(SCENE_W, SCENE_H);

    stageEl.appendChild(canvas);
    overlay.appendChild(stageEl);

    hintEl = document.createElement('div');
    hintEl.className = 's7-screensaver-hint';
    overlay.appendChild(hintEl);

    let touchStart: { id: number; x: number; y: number } | null = null;
    overlay.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') {
        close();
        return;
      }
      touchStart = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    overlay.addEventListener('pointerup', (e) => {
      if (!touchStart || e.pointerId !== touchStart.id) return;
      const dx = e.clientX - touchStart.x;
      const dy = e.clientY - touchStart.y;
      touchStart = null;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        cyclePalette(dx < 0 ? 1 : -1, true);
        return;
      }
      close();
    });
    overlay.addEventListener('pointercancel', () => {
      touchStart = null;
    });
    document.body.appendChild(overlay);

    shotPalettes = buildThemePalettes(getTheme());
    manualPalette = false;
    paletteIdx = 0;
    lastTs = 0;
    bag = nextShuffledBag(-1);
    currentShot = bag.shift()!;
    shotElapsed = 0;

    syncBackdrop();
    drawCurrentShot();
    applyTransformAndOpacity();
    const isTouchOnly =
      window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
    showHint(
      isTouchOnly
        ? 'Swipe for palette, or tap to return'
        : canFullscreen()
          ? 'Press Space for palette, F for full screen, or click to exit'
          : 'Press Space for palette, or click to exit',
      3400,
    );

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onResize);
    motion.addEventListener('change', onMotionChange);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    if (!isReduced()) rafId = requestAnimationFrame(loop);
  };

  const close = () => {
    if (!overlay) return;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (hintTimer !== null) {
      window.clearTimeout(hintTimer);
      hintTimer = null;
    }
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('resize', onResize);
    motion.removeEventListener('change', onMotionChange);
    document.removeEventListener('fullscreenchange', onFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    if (enteredFullscreenBySaver && isFullscreen()) {
      void setFullscreen(false).catch(() => {});
    }
    enteredFullscreenBySaver = false;
    overlay.remove();
    overlay = null;
    stageEl = null;
    canvas = null;
    ctx = null;
    fb = null;
    blitter = null;
    hintEl = null;
  };

  return {
    open,
    close,
    isOpen: () => overlay !== null,
  };
}
