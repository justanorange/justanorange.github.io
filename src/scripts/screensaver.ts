import { canFullscreen, isFullscreen, setFullscreen } from './fullscreen';
import { BitFB } from './screensaver/framebuffer';
import { FastLcdBlitter, LCD_PITCH } from './screensaver/lcd';
import { ALL_PALETTES, type SaverPalette } from './screensaver/palettes';
import { SHOT_DURATION, WAVE_SEC, type ShotHistory, createShotHistory } from './screensaver/scenes';

const SCENE_W = 280;
const SCENE_H = 200;
const CSS_PITCH = 10; // 2800 × 2000 CSS pixels, supersampled at LCD_PITCH
const SCENE_FPS = 60;
const CURSOR_IDLE_MS = 1500;

export type ScreensaverController = {
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
};

/** Allocate canvases on open and release them and global handlers on close. */
export function createScreensaver(getTheme: () => SaverPalette): ScreensaverController {
  let overlay: HTMLDivElement | null = null;
  let stageEl: HTMLDivElement | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let fb: BitFB | null = null;
  let blitter: FastLcdBlitter | null = null;
  let hintEl: HTMLDivElement | null = null;
  let hintTimer: number | null = null;
  let cursorTimer: number | null = null;
  let enteredFullscreenBySaver = false;
  let rafId = 0;
  let lastTs = 0;
  let shotElapsed = 0;
  let shotEnd = SHOT_DURATION;
  let sceneFrame = -1;
  let wasWaving = false;
  let visibleLeft = 0;
  let visibleWidth = SCENE_W;
  let activePalette: SaverPalette;
  let paletteIndex = -1;
  let history: ShotHistory;
  let pendingStep: 1 | -1 | null = null;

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

  const scheduleCursorHide = () => {
    if (!overlay) return;
    overlay.classList.remove('is-cursor-hidden');
    if (cursorTimer !== null) window.clearTimeout(cursorTimer);
    cursorTimer = window.setTimeout(() => {
      cursorTimer = null;
      overlay?.classList.add('is-cursor-hidden');
    }, CURSOR_IDLE_MS);
  };

  const syncBackdrop = () => {
    if (overlay) overlay.style.background = activePalette.bg;
  };

  const drawCurrentShot = (force = false) => {
    if (!fb || !ctx || !blitter) return;
    const reduced = isReduced();
    const animate = history.current.scene.animated && !reduced;
    const frame = animate ? Math.floor(shotElapsed * SCENE_FPS) : 0;
    const exiting = shotElapsed >= shotEnd - WAVE_SEC;
    const waving = !reduced && (shotElapsed < WAVE_SEC || exiting);
    const responseTime = animate && !force && !waving && !wasWaving && sceneFrame >= 0
      ? (frame - sceneFrame) / SCENE_FPS
      : 0;

    // Cap widget and pointer updates separately from the wave and camera.
    if (force || frame !== sceneFrame) {
      sceneFrame = frame;
      history.current.scene.draw(fb, new Date(), animate ? shotElapsed : undefined);
    } else if (!waving && !wasWaving) {
      return;
    }
    wasWaving = waving;
    const wave = waving ? {
      left: visibleLeft,
      width: visibleWidth,
      progress: (exiting ? shotElapsed - (shotEnd - WAVE_SEC) : shotElapsed) / WAVE_SEC,
      exiting,
    } : undefined;
    blitter.blit(fb, ctx, activePalette, wave, responseTime);
  };

  const advanceShot = () => {
    history.move(pendingStep ?? 1);
    pendingStep = null;
    shotElapsed = Math.max(0, shotElapsed - shotEnd);
    shotEnd = SHOT_DURATION;
    sceneFrame = -1;
  };

  const applyTransform = () => {
    if (!stageEl) return;
    const shot = history.current.scene;
    const frac = isReduced() ? 0.5 : Math.min(1, shotElapsed / SHOT_DURATION);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const baseScale = Math.max(0.35, Math.min(1.35, Math.hypot(vw, vh) / Math.hypot(1280, 800)));
    // Keep the keys and typed commands in view on narrow screens.
    const calculator = shot.id === 'calculator';
    const typing = shot.id === 'kranz' || shot.focusAt !== undefined;
    const panScale = calculator || typing ? Math.min(baseScale, vw / 1440, vh / 900) : baseScale;
    // Tilt the keypad the other way in portrait so the bottom row sits under the readout.
    const tilt = calculator && vw < vh ? -1 : 1;
    const [dx, dy] = history.current.direction;
    const tx = dx * (2 * frac - 1) * panScale;
    const ty = dy * (2 * frac - 1) * panScale;

    // Project the viewport (including the full glide) back onto the LCD.
    // Limit off-centre framing so the edges stay covered even in portrait.
    const maxTx = Math.abs(dx) * panScale;
    const maxTy = Math.abs(dy) * panScale;
    const coverW = (0.914 * (vw + 2 * maxTx) + 0.452 * (vh + 2 * maxTy)) * 1.03;
    const coverH = (0.407 * (vw + 2 * maxTx) + 1.016 * (vh + 2 * maxTy)) * 1.03;
    const width = SCENE_W * CSS_PITCH;
    const height = SCENE_H * CSS_PITCH;
    const scale = calculator ? Math.min(baseScale * shot.scale, vh / 1120) : baseScale * shot.scale;
    const vwScale = Math.max(coverW / width, coverH / height, scale);
    const offset = (focus: number, size: number, cover: number) => {
      const limit = Math.max(0, (size - cover / vwScale) / 2);
      return Math.max(-limit, Math.min(limit, size / 2 - focus * CSS_PITCH));
    };
    let focusX = shot.focusX;
    if (shot.focusAt !== undefined) {
      // Follow the address on phones where the whole word cannot fit.
      const pitchX = 0.914 * vwScale * CSS_PITCH;
      const overflow = Math.max(0, 52 - (vw / 2 - maxTx) / pitchX);
      const progress = isReduced() ? 1 : Math.min(1, Math.max(0, (shotElapsed - 4) / (shot.focusAt - 4)));
      focusX += overflow * (2 * progress - 1);
    }
    const x = offset(focusX, width, coverW);
    const y = offset(shot.focusY, height, coverH);

    // Sweep across the visible crop, avoiding a long empty interval while
    // offscreen cells at either end of the framebuffer change size.
    visibleWidth = (0.914 * vw + 0.452 * vh) / (vwScale * CSS_PITCH);
    const centre = width / 2 - x - (0.914 * tx + tilt * 0.452 * ty) / vwScale;
    visibleLeft = centre / CSS_PITCH - visibleWidth / 2;

    stageEl.style.transform =
      `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${vwScale.toFixed(3)}) ` +
      `rotateX(26deg) rotateZ(${tilt * 24}deg) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  };

  const loop = (ts: number) => {
    rafId = 0;
    if (!overlay) return;
    const dt = lastTs > 0 ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
    lastTs = ts;
    shotElapsed += dt;

    if (shotElapsed >= shotEnd) advanceShot();
    applyTransform();
    drawCurrentShot();
    if (!isReduced()) rafId = requestAnimationFrame(loop);
  };

  const onMotionChange = () => {
    if (rafId) cancelAnimationFrame(rafId);
    lastTs = 0;
    // Complete a requested step immediately when motion is disabled mid-wave.
    if (pendingStep !== null) advanceShot();
    if (isReduced()) shotElapsed = SHOT_DURATION / 2;
    rafId = isReduced() ? 0 : requestAnimationFrame(loop);
    applyTransform();
    drawCurrentShot(true);
  };

  const cyclePalette = (dir: 1 | -1 = 1, viaTouch = false) => {
    // Custom colours sit outside the cycle. Enter at the first or last item.
    const start = paletteIndex < 0 && dir < 0 ? 0 : paletteIndex;
    paletteIndex = (start + dir + ALL_PALETTES.length) % ALL_PALETTES.length;
    activePalette = ALL_PALETTES[paletteIndex];
    syncBackdrop();
    drawCurrentShot(true);
    if (viaTouch) {
      showHint(`Palette: ${activePalette.label} (swipe for next, tap to return)`);
    } else {
      const fsPart = canFullscreen() ? ', F for full screen' : '';
      showHint(`Palette: ${activePalette.label} (Space to cycle${fsPart}, Click or Esc to exit)`);
    }
  };

  const stepShot = (dir: 1 | -1) => {
    pendingStep = dir;
    if (isReduced()) {
      advanceShot();
      shotElapsed = SHOT_DURATION / 2;
      applyTransform();
      drawCurrentShot(true);
      return;
    }
    // Finish any incoming wave, and never shorten or restart an outgoing one.
    shotEnd = Math.min(shotEnd, Math.max(shotElapsed, WAVE_SEC) + WAVE_SEC);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!overlay) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    const noMod = !e.metaKey && !e.ctrlKey && !e.altKey;
    if (noMod && (e.code === 'Space' || e.key === ' ')) {
      cyclePalette(1, false);
      return;
    }
    if (noMod && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      stepShot(e.key === 'ArrowRight' ? 1 : -1);
      return;
    }
    if (noMod && (e.code === 'KeyF' || e.key.toLowerCase() === 'f') && canFullscreen()) {
      toggleFullscreen();
      return;
    }
    close();
  };

  const onResize = () => {
    applyTransform();
  };

  const onFullscreenChange = () => {
    if (!isFullscreen()) enteredFullscreenBySaver = false;
    applyTransform();
    scheduleCursorHide();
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
    overlay.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') scheduleCursorHide();
    });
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

    activePalette = getTheme();
    paletteIndex = ALL_PALETTES.findIndex((p) => p.label === activePalette.label);
    lastTs = 0;
    history = createShotHistory();
    pendingStep = null;
    shotElapsed = isReduced() ? SHOT_DURATION / 2 : 0;
    shotEnd = SHOT_DURATION;

    syncBackdrop();
    scheduleCursorHide();
    applyTransform();
    drawCurrentShot(true);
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
    if (cursorTimer !== null) {
      window.clearTimeout(cursorTimer);
      cursorTimer = null;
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
