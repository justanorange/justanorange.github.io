import {
  previewSound,
  resetSoundSettings,
  setKeyboardSound,
  setMouseLevel,
  setVolume,
  soundSettings,
} from './sound';
import { MOUSE_LEVELS } from './sound/synthesis';

// Map the eight System 7 detents (0..7) onto the stored gain scale (0..10).
const VOLUME_STEPS = [0, 1, 2, 3, 4, 6, 8, 10];

function thumbSvg() {
  return `<svg class="sound-thumb" width="26" height="13" viewBox="0 0 26 13" aria-hidden="true" shape-rendering="crispEdges">
    <rect x="0.5" y="0.5" width="25" height="12" rx="2" fill="var(--surface)" stroke="currentColor" stroke-width="1"/>
    <line x1="6" y1="4.5" x2="20" y2="4.5" stroke="currentColor" stroke-width="1"/>
    <line x1="6" y1="8.5" x2="20" y2="8.5" stroke="currentColor" stroke-width="1"/>
  </svg>`;
}

function positionThumb(input: HTMLInputElement) {
  const step = input.valueAsNumber;
  input.parentElement!.style.setProperty('--step', String(step));
  if (input.name === 'mouse') input.setAttribute('aria-valuetext', MOUSE_LEVELS[step]);
}

// A click or drag previews each new detent once. A drag starts on the
// current thumb, so defer that unchanged value until a stationary click.
function bindScale(scale: HTMLElement) {
  const slider = scale.parentElement!.querySelector('input')!;
  let unchanged = false;
  let activeKeyCode: string | undefined;
  slider.addEventListener('pointerdown', (event) => {
    activeKeyCode = undefined;
    unchanged = event.button === 0;
  });
  slider.addEventListener('keydown', (event) => {
    activeKeyCode = event.code || event.key;
  });
  slider.addEventListener('keyup', () => {
    activeKeyCode = undefined;
  });
  slider.addEventListener('blur', () => {
    activeKeyCode = undefined;
  });
  slider.addEventListener('input', () => {
    unchanged = false;
    if (slider.name === 'volume') setVolume(VOLUME_STEPS[slider.valueAsNumber]);
    else setMouseLevel(slider.valueAsNumber);
    positionThumb(slider);
    previewSound(slider.name === 'volume', activeKeyCode);
  });
  slider.addEventListener('pointercancel', () => {
    unchanged = false;
  });
  slider.addEventListener('click', () => {
    if (unchanged) previewSound(slider.name === 'volume');
    unchanged = false;
  });

  scale.querySelectorAll<HTMLElement>(':scope > span').forEach((stop, index) => {
    const select = (keyCode?: string) => {
      activeKeyCode = keyCode;
      slider.valueAsNumber = slider.name === 'volume' ? Number(slider.max) - index : index;
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    };
    stop.addEventListener('pointerdown', (event) => {
      if (event.button === 0) select(undefined);
    });
    stop.addEventListener('click', (event) => {
      if (event.detail === 0) select('Enter');
    });
  });
}

/** Map stored gain to the next supported detent without playing a preview. */
export function syncSoundPanel(root: HTMLElement): void {
  const settings = soundSettings();
  root.querySelector<HTMLInputElement>('[name="keyboard"]')!.checked = settings.keyboard;
  const volume = root.querySelector<HTMLInputElement>('[name="volume"]')!;
  const volIdx = VOLUME_STEPS.findIndex((level) => level >= settings.volume);
  volume.valueAsNumber = volIdx === -1 ? VOLUME_STEPS.length - 1 : volIdx;
  const mouse = root.querySelector<HTMLInputElement>('[name="mouse"]')!;
  mouse.valueAsNumber = settings.mouseLevel;
  positionThumb(volume);
  positionThumb(mouse);
}

/** Preview each new detent after applying its level to the mixer. */
export function buildSoundPanel(close: () => void): HTMLElement {
  const panel = document.createElement('div');
  panel.className = 's7-sound-panel';
  panel.innerHTML = `
    <label class="sound-volume" data-sound-preview>
      <span class="sound-caption">Speaker<br>Volume</span>
      <span class="sound-volume-scale" aria-hidden="true">
        ${VOLUME_STEPS.map((_, i) => `<span class="sound-tick">${7 - i}</span>`).join('')}
      </span>
      <input type="range" name="volume" min="0" max="7" step="1" aria-label="Speaker volume">
      ${thumbSvg()}
    </label>
    <div class="sound-options">
      <label class="sound-check">
        <input type="checkbox" name="keyboard">
        <span>Keyboard sounds</span>
      </label>
    </div>
    <label class="sound-mouse" data-sound-preview>
      <span class="sound-caption">Mouse clicks</span>
      <input type="range" name="mouse" min="0" max="3" step="1" aria-label="Mouse clicks">
      ${thumbSvg()}
      <span class="sound-stops" aria-hidden="true">
        ${MOUSE_LEVELS.map((label) => `<span class="sound-stop">${label}</span>`).join('')}
      </span>
    </label>
    <div class="sound-actions">
      <button type="button" class="s7-btn" data-defaults data-sound-preview>Defaults</button>
      <button type="button" class="s7-btn s7-btn-default" data-close>OK</button>
    </div>`;
  syncSoundPanel(panel);
  bindScale(panel.querySelector<HTMLElement>('.sound-volume-scale')!);
  bindScale(panel.querySelector<HTMLElement>('.sound-stops')!);
  const keyboard = panel.querySelector<HTMLInputElement>('[name="keyboard"]')!;
  keyboard.addEventListener('input', () => setKeyboardSound(keyboard.checked));
  panel.querySelector('[data-defaults]')!.addEventListener('click', (event) => {
    resetSoundSettings();
    syncSoundPanel(panel);
    if (event instanceof MouseEvent && event.detail > 0) previewSound(true);
  });
  panel.querySelector('[data-close]')!.addEventListener('click', close);
  return panel;
}
