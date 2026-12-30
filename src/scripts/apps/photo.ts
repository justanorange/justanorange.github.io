import { palette } from '../display/palette';
import { ditherCanvasSize, renderAtkinsonPortrait } from '../dither';

/** Refresh the visible mono canvas on resize. The owner disconnects the observer on close. */
export function buildPhotoViewerContent(): {
  root: HTMLElement;
  resizeObserver: ResizeObserver | null;
  refreshPortrait: () => void;
} {
  const root = document.createElement('div');
  root.className = 's7-photo-viewer';

  const bar = document.createElement('div');
  bar.className = 's7-photo-bar';
  const modeGroup = document.createElement('div');
  modeGroup.className = 's7-photo-modes';
  const ditherBtn = document.createElement('button');
  ditherBtn.type = 'button';
  ditherBtn.className = 's7-photo-mode is-active';
  ditherBtn.textContent = 'Mono';
  const origBtn = document.createElement('button');
  origBtn.type = 'button';
  origBtn.className = 's7-photo-mode';
  origBtn.textContent = 'Color';
  modeGroup.append(ditherBtn, origBtn);

  const info = document.createElement('span');
  info.className = 's7-photo-info';
  info.textContent = '720 x 720, JPEG';
  bar.append(modeGroup, info);

  const stageWrap = document.createElement('div');
  stageWrap.className = 's7-photo-stage';

  const canvas = document.createElement('canvas');
  canvas.className = 's7-photo-canvas';

  const img = document.createElement('img');
  img.className = 's7-photo-img';
  img.src = './img/photo.jpg';
  img.alt = 'Vladimir Lobas';
  img.hidden = true;

  stageWrap.append(canvas, img);
  root.append(bar, stageWrap);

  let lastRender = '';
  const renderExact = () => {
    // Color mode hides the canvas. Measure it only when Mono is visible again.
    if (canvas.hidden || !canvas.clientWidth) return;
    const side = ditherCanvasSize(canvas.clientWidth, false);
    const key = `${side}:${palette.surface}:${palette.ink}`;
    if (key === lastRender) return;
    lastRender = key;
    renderAtkinsonPortrait(canvas, img.src, side, side, palette.surface, palette.ink).catch(() => {
      if (lastRender === key) lastRender = '';
    });
  };

  let ro: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(renderExact);
    ro.observe(stageWrap);
  }

  const setMode = (mode: 'dither' | 'original') => {
    const isDither = mode === 'dither';
    ditherBtn.classList.toggle('is-active', isDither);
    origBtn.classList.toggle('is-active', !isDither);
    canvas.hidden = !isDither;
    img.hidden = isDither;
    if (isDither) renderExact();
  };
  ditherBtn.addEventListener('click', () => setMode('dither'));
  origBtn.addEventListener('click', () => setMode('original'));

  return { root, resizeObserver: ro, refreshPortrait: renderExact };
}
