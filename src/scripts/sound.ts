import { clearKeyMix, play, updateGain } from './sound/mixer';
import {
  DEFAULT_ACTIVE_VOLUME,
  DEFAULT_MOUSE_LEVEL,
  KEYBOARD_KEY,
  MOUSE_KEY,
  SOUND_STORAGE_KEY,
  VOLUME_KEY,
  loadInitialVolume,
  saveLevel,
  storedLevel,
} from './sound/preferences';
import { MAX_MOUSE_LEVEL, buttons, keySound, mouseSound, type MouseButton } from './sound/synthesis';

let volume = loadInitialVolume();
let keyboard = storedLevel(KEYBOARD_KEY, 1, 1) === 1;
let mouseLevel = storedLevel(MOUSE_KEY, DEFAULT_MOUSE_LEVEL, MAX_MOUSE_LEVEL);
updateGain(volume);
let audioCtx: AudioContext | null = null;
const changeListeners = new Set<() => void>();

function notifyChange() {
  for (const fn of changeListeners) fn();
}

/** Subscribe to local preference changes and return the unsubscribe function. */
export function onSoundChange(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => changeListeners.delete(listener);
}

function getContext(): AudioContext | null {
  if (volume === 0) return null;
  try {
    const Ctor =
      window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx ??= new Ctor({ latencyHint: 'interactive' });
    return audioCtx;
  } catch {
    return null;
  }
}

const pressed = new Map<string, { start: number; button?: MouseButton }>();
const pending = new Map<string, { at: number; source: AudioBufferSourceNode }>();
const awaitingResume = new Map<string, { token: number; released: boolean }>();
let resumeToken = 0;

function cancel(input: string) {
  awaitingResume.delete(input);
  pressed.delete(input);
  const release = pending.get(input);
  if (release && release.at > release.source.context.currentTime) release.source.stop();
  pending.delete(input);
}

/** Forget held inputs and cancel delayed releases on blur and desktop restart. */
export function resetInputSounds(): void {
  awaitingResume.clear();
  pressed.clear();
  clearKeyMix();
  for (const input of pending.keys()) cancel(input);
}

function startPress(ctx: AudioContext, input: string, button?: MouseButton, delay = 0) {
  const buffer = button ? mouseSound(ctx, false, button, mouseLevel) : keySound(ctx, input, false);
  const now = ctx.currentTime + delay;
  play(ctx, buffer, now, input, button);
  pressed.set(input, { start: now, button });
}

function press(input: string, button?: MouseButton, delay = 0) {
  cancel(input);
  if (button ? mouseLevel === 0 : !keyboard) return;
  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === 'running') {
    startPress(ctx, input, button, delay);
    return;
  }
  // Never queue audio onto a suspended AudioContext (e.g. pressing Command alone
  // before a user gesture): otherwise stale keypresses would burst out together
  // on the next mouse click. Only play if THIS event unlocks the context right away.
  const token = ++resumeToken;
  const requestedAt = performance.now();
  awaitingResume.set(input, { token, released: false });
  ctx.resume().then(() => {
    const entry = awaitingResume.get(input);
    if (!entry || entry.token !== token) return;
    awaitingResume.delete(input);
    if (ctx.state !== 'running') return;
    if (performance.now() - requestedAt > 80) return;
    if (volume === 0 || (button ? mouseLevel === 0 : !keyboard)) return;
    startPress(ctx, input, button, delay);
    if (entry.released) release(input);
  }).catch(() => {
    if (awaitingResume.get(input)?.token === token) awaitingResume.delete(input);
  });
}

function release(input: string) {
  const waiting = awaitingResume.get(input);
  if (waiting) {
    waiting.released = true;
    return;
  }
  const stroke = pressed.get(input);
  pressed.delete(input);
  if (!stroke || !audioCtx || audioCtx.state !== 'running') return;
  const { start, button } = stroke;
  const ctx = audioCtx;
  const buffer = button ? mouseSound(ctx, true, button, mouseLevel) : keySound(ctx, input, true);
  // Trackpads and mobile virtual keyboards report both edges almost at once.
  // Stretch only instant taps; a held key or button stays silent until release.
  const now = ctx.currentTime;
  const at = Math.max(now, start + 0.080);
  const source = play(ctx, buffer, at, input, button);
  if (at > now) {
    pending.set(input, { at, source });
    source.onended = () => {
      if (pending.get(input)?.source === source) pending.delete(input);
    };
  }
}

/** Preview only the device that changed a slider. Keyboard previews wait for keyup. */
export function previewSound(masterVolume: boolean, keyCode?: string): void {
  if (volume === 0) return;
  if (keyCode) {
    if (!keyboard) return;
    press(keyCode, undefined, masterVolume ? 0.006 : 0);
    return;
  }
  if (mouseLevel === 0) return;
  const input = `pointer:preview:${mouseLevel}:${volume}`;
  press(input, buttons[0], masterVolume ? 0.006 : 0);
  release(input);
}

const SLIDER_NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown']);

/** Capture input before controls or the screen saver consume events. */
export function installInputSounds(muted: () => boolean): void {
  function pointerButton(e: PointerEvent, down: boolean) {
    const button = buttons[e.button];
    if (!button) return;
    const input = `pointer:${e.pointerId}:${e.button}`;
    // The two sound controls play after applying their selected value.
    if (down && e.button === 0 && e.target instanceof Element && e.target.closest('[data-sound-preview]')) return;
    if (muted()) cancel(input);
    else if (!down) release(input);
    else if (e.type === 'pointerdown' || !pressed.has(input)) press(input, button);
  }
  window.addEventListener('pointerdown', (e) => pointerButton(e, true), true);
  window.addEventListener('pointerup', (e) => pointerButton(e, false), true);
  // While another button is held, button transitions arrive as pointermove.
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.button < 0) return;
    const mask = buttons[e.button]?.mask;
    if (mask && (e.buttons & ~mask)) pointerButton(e, (e.buttons & mask) !== 0);
  }, true);
  window.addEventListener('pointercancel', (e) => {
    for (const index of buttons.keys()) cancel(`pointer:${e.pointerId}:${index}`);
  }, true);
  window.addEventListener('keydown', (e) => {
    if (SLIDER_NAV_KEYS.has(e.key) && e.target instanceof Element && e.target.closest('[data-sound-preview]')) return;
    if (!e.repeat && !muted()) press(e.code || e.key);
  }, true);
  window.addEventListener('keyup', (e) => {
    const code = e.code || e.key;
    if (muted()) cancel(code);
    else release(code);
  }, true);
  window.addEventListener('blur', resetInputSounds);
  document.addEventListener('visibilitychange', resetInputSounds);
}

/** The speaker icon tracks master gain independently of device switches. */
export function isSoundEnabled(): boolean {
  return volume > 0;
}

/** Return a snapshot of the current tab’s settings for the control panel. */
export function soundSettings(): { keyboard: boolean; volume: number; mouseLevel: number } {
  return { keyboard, volume, mouseLevel };
}

function cancelDevice(mouse: boolean) {
  for (const input of [...awaitingResume.keys(), ...pressed.keys(), ...pending.keys()]) {
    if (input.startsWith('pointer:') === mouse) cancel(input);
  }
}

/** Cancel held and scheduled keyboard strokes when disabling key sounds. */
export function setKeyboardSound(value: boolean): void {
  keyboard = value;
  saveLevel(KEYBOARD_KEY, Number(value));
  if (!keyboard) {
    clearKeyMix();
    cancelDevice(false);
  }
  notifyChange();
}

/** Set stored gain on the 0–10 scale. Zero also cancels pending releases. */
export function setVolume(value: number): void {
  if (!Number.isInteger(value) || value < 0 || value > 10) return;
  volume = value;
  saveLevel(VOLUME_KEY, value);
  saveLevel(SOUND_STORAGE_KEY, volume > 0 ? 1 : 0);
  if (!volume) resetInputSounds();
  else getContext();
  updateGain(volume);
  notifyChange();
}

/** Select a damping preset by index. Off cancels pending pointer strokes. */
export function setMouseLevel(value: number): void {
  if (!Number.isInteger(value) || value < 0 || value > MAX_MOUSE_LEVEL) return;
  mouseLevel = value;
  saveLevel(MOUSE_KEY, value);
  if (mouseLevel === 0) cancelDevice(true);
  notifyChange();
}

/** Restore all three defaults through their usual persistence and audio paths. */
export function resetSoundSettings(): void {
  setMouseLevel(DEFAULT_MOUSE_LEVEL);
  setKeyboardSound(true);
  setVolume(DEFAULT_ACTIVE_VOLUME);
}
