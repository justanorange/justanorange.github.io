// Each contact excites a short cluster of resonances. All times below are in ms
// except AudioContext timestamps (seconds).
const SOUND_STORAGE_KEY = 'macintosh-system-sound';
const VOLUME_KEY = 'macintosh-sound-volume';
const MOUSE_KEY = 'macintosh-mouse-level';
const KEYBOARD_KEY = 'macintosh-keyboard-sound';
const GAIN_REF_VOLUME = 8;
const DEFAULT_ACTIVE_VOLUME = 4; // Step 4 of 7 on the System 7 speaker scale
export const MOUSE_LEVELS = ['Off', 'Soft', 'Medium', 'Loud'] as const;
const MAX_MOUSE_LEVEL = MOUSE_LEVELS.length - 1;
const DEFAULT_MOUSE_LEVEL = 2; // Medium

function storedLevel(key: string, fallback: number, max = 10): number {
  try {
    const raw = localStorage.getItem(key);
    const value = Number(raw);
    if (raw != null && Number.isInteger(value) && value >= 0 && value <= max) return value;
  } catch {}
  return fallback;
}

function saveLevel(key: string, value: number) {
  try {
    localStorage.setItem(key, String(value));
  } catch {}
}

function loadInitialVolume(): number {
  try {
    if (localStorage.getItem(VOLUME_KEY) != null) {
      return storedLevel(VOLUME_KEY, DEFAULT_ACTIVE_VOLUME);
    }
    if (localStorage.getItem(SOUND_STORAGE_KEY) === '0') return 0;
  } catch {}
  return DEFAULT_ACTIVE_VOLUME;
}

let volume = loadInitialVolume();
let keyboard = storedLevel(KEYBOARD_KEY, 1, 1) === 1;
let mouseLevel = storedLevel(MOUSE_KEY, DEFAULT_MOUSE_LEVEL, MAX_MOUSE_LEVEL);
let output: GainNode | undefined;
let audioCtx: AudioContext | null = null;
const changeListeners = new Set<() => void>();

function notifyChange() {
  for (const fn of changeListeners) fn();
}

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

function jitter(amount: number): number {
  return 1 + (2 * Math.random() - 1) * amount;
}

// A key keeps its pitch and damping across visits and keyboard layouts.
const caps = {
  letter:  { body: 665, contact: 1120, duration: 32, wire: 0,    level: 0.024 },
  control: { body: 550, contact: 955,  duration: 39, wire: 0,    level: 0.025 },
  shift:   { body: 535, contact: 980,  duration: 40, wire: 0.13, level: 0.026 },
  enter:   { body: 490, contact: 910,  duration: 44, wire: 0.18, level: 0.028 },
  space:   { body: 445, contact: 850,  duration: 54, wire: 0.34, level: 0.031 },
};

function seededVariation(code: string) {
  let seed = 2166136261;
  for (let i = 0; i < code.length; i++) seed = Math.imul(seed ^ code.charCodeAt(i), 16777619);
  return (amount: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return 1 + (seed / 0x80000000 - 1) * amount;
  };
}

function keyProfile(code: string) {
  let cap = caps.letter;
  if (code === 'Space' || code === ' ') cap = caps.space;
  else if (code === 'Enter' || code === 'NumpadEnter') cap = caps.enter;
  else if (/^(Shift|Backspace|Numpad(Add|0))/.test(code)) cap = caps.shift;
  else if (/^(Control|Alt|Meta|Tab|CapsLock|Backslash)/.test(code)) cap = caps.control;

  const variation = seededVariation(code);
  return {
    space: cap === caps.space,
    body: cap.body * variation(0.12),
    contact: cap.contact * variation(0.14),
    duration: cap.duration * variation(0.1),
    wire: cap.wire,
    level: cap.level * variation(0.055),
    variation,
  };
}

type Resonance = {
  hz: number;
  spread: number;
  attack: number;
  duration: number;
  weight: number;
  delay?: number;
  diffuse?: boolean;
};

function render(
  ctx: AudioContext,
  layers: Resonance[],
  level: number,
  variation: (amount: number) => number,
): AudioBuffer {
  const samplesPerMs = ctx.sampleRate / 1000;
  const length = Math.max(...layers.map((l) => (l.delay ?? 0) + l.duration));
  const buffer = ctx.createBuffer(1, Math.ceil(length * samplesPerMs), ctx.sampleRate);
  const out = buffer.getChannelData(0);
  const wave = new Float32Array(out.length);
  for (const layer of layers) {
    const offset = Math.floor((layer.delay ?? 0) * samplesPerMs);
    const count = Math.floor(layer.duration * samplesPerMs);
    const attack = layer.attack * samplesPerMs;
    // Inharmonic modes with fresh phases give each tap a slightly different
    // texture. Fixed frequencies avoid a falling drum-like pitch.
    wave.fill(0);
    // More closely spaced modes with independent phases make a short
    // noise burst for switch friction without a continuous noise floor.
    const modes = layer.diffuse ? 48 : 12;
    const weight = layer.weight * Math.sqrt(12 / modes);
    for (let m = 0; m < modes; m++) {
      const position = (2 * m + variation(0.85)) / modes - 1;
      const step = 2 * Math.PI * layer.hz * (1 + position * layer.spread) / ctx.sampleRate;
      const phase = layer.diffuse
        ? Math.random() * 2 * Math.PI
        : Math.PI * variation(1) + (Math.random() - 0.5) * 0.8;
      // sin(x + step) = 2 cos(step) sin(x) - sin(x - step).
      const coefficient = 2 * Math.cos(step);
      let previous = Math.sin(phase - step);
      let current = Math.sin(phase);
      for (let i = 0; i < count; i++) {
        wave[i] += current;
        const next = coefficient * current - previous;
        previous = current;
        current = next;
      }
    }
    for (let i = 0; i < count; i++) {
      const u = Math.min(1, i / attack);
      const v = Math.max(0, (i - attack) / (count - attack));
      const decay = (1 - v) ** 3;
      const tail = (1 + 6 * v) * decay * decay;
      out[offset + i] += wave[i] * weight * u * u * (3 - 2 * u) * tail;
    }
  }

  // Control energy across random phases, with headroom for overlapping keys.
  let energy = 0;
  let peak = 0;
  for (const sample of out) {
    energy += sample * sample;
    peak = Math.max(peak, Math.abs(sample));
  }
  const scale = Math.min(0.25 / peak, level * Math.sqrt(40 * samplesPerMs / energy));
  for (let i = 0; i < out.length; i++) out[i] *= scale;
  return buffer;
}

function keySound(ctx: AudioContext, code: string, up: boolean): AudioBuffer {
  const cap = keyProfile(code);
  const pitch = jitter(0.025) * (up ? 1.14 : 1);
  const duration = cap.duration * jitter(0.07) * (up ? 0.69 : 1);
  const layers: Resonance[] = [
    { hz: cap.body * pitch, spread: 0.42, attack: 2.9, duration: duration * 0.72, weight: up ? 0.46 : 0.69 },
    { hz: cap.contact * pitch, spread: 0.54, attack: 2.2, duration: duration * 0.74, weight: 0.76 },
    { hz: 2740 * pitch, spread: 0.51, attack: 1.6, duration: 17, weight: 0.39, diffuse: true },
    { hz: 5520 * pitch, spread: 0.49, attack: 1.1, duration: 13, weight: 0.25, diffuse: true },
  ];
  if (cap.wire) {
    // The stabilizer settles slightly after the cap bottoms out.
    layers.push(
      { hz: 1590 * pitch, spread: 0.24, attack: 3.5, duration, weight: cap.wire * 0.7 },
      { hz: 3620 * pitch, spread: 0.31, attack: 1.3, duration: duration * 0.57, delay: 4 * jitter(0.25), weight: cap.wire },
    );
  }
  if (up && cap.space) {
    // The two ends of the long cap spring back a few milliseconds apart.
    layers.push({
      hz: 1830 * pitch, spread: 0.28, attack: 1.9, duration: 25,
      delay: 3.5 * jitter(0.2), weight: 0.55,
    });
  }
  const returnLevel = cap.space ? 0.55 : 0.25;
  return render(ctx, layers, cap.level * jitter(0.08) * (up ? returnLevel : 1), cap.variation);
}

// PointerEvent.button order. All three switches excite the same shell.
const buttons = [
  { name: 'left',  mask: 1, pan: -0.18, pitch: 0.96, travel: 1.04, shell: 1.12, snap: 0.21, rebound: 0.50, friction: 0.49 },
  { name: 'wheel', mask: 4, pan:  0,    pitch: 0.84, travel: 0.63, shell: 0.75, snap: 0.14, rebound: 0.18, friction: 0.29 },
  { name: 'right', mask: 2, pan:  0.18, pitch: 1.14, travel: 0.91, shell: 0.78, snap: 0.30, rebound: 0.42, friction: 0.32 },
];
type MouseButton = (typeof buttons)[number];

function mouseSound(ctx: AudioContext, up: boolean, button: MouseButton): AudioBuffer {
  const pitch = button.pitch * (up ? 1.17 : 1) * jitter(0.022);
  const travel = button.travel * jitter(0.05);
  const variation = seededVariation(button.name + (up ? '-up' : '-down'));
  // Keep the shell short. The top end comes from friction at the switch
  // rather than a sustained, pitched resonance of the plastic.
  const friction = button.friction * (up ? 0.8 : 1);
  const layers: Resonance[] = [
    { hz: 785, spread: 0.33, attack: 1.8, duration: (up ? 17 : 22) * travel, weight: button.shell * (up ? 0.68 : 1) },
    { hz: 1820 * pitch, spread: 0.44, attack: 1.5, duration: 10 * travel, weight: up ? 0.90 : 0.73 },
    { hz: 3040 * pitch, spread: 0.32, attack: 1.4, duration: 8 * travel, weight: button.snap },
    { hz: 1160 * pitch, spread: 0.35, attack: 1.6, duration: 12 * travel, delay: 5 * travel * jitter(0.12), weight: button.rebound },
    { hz: 5100, spread: 0.43, attack: 1.65, duration: 10 * travel, delay: 0.45, weight: friction, diffuse: true },
    { hz: 8050, spread: 0.32, attack: 1.4, duration: 8 * travel, delay: 0.45, weight: friction * 0.64, diffuse: true },
  ];
  let level = (up ? 0.020 : 0.033) * jitter(0.05);
  if (mouseLevel < MAX_MOUSE_LEVEL) {
    // A felt pad cushions the impact and absorbs the rebound. Keep a little
    // switch friction above the softer, longer rustle of the fabric.
    const felt = MAX_MOUSE_LEVEL - mouseLevel;
    for (const layer of layers) {
      layer.attack *= 1 + 0.48 * felt;
      layer.duration *= 1 - 0.12 * felt;
      const damping = layer.diffuse ? 0.42 : layer.delay ? 0.36 : 0.68;
      layer.weight *= damping ** felt;
    }
    layers.push({
      hz: 1260 - 240 * (felt - 1), spread: 0.68, attack: 2 + felt, duration: (20 + 4 * felt) * travel,
      weight: 0.56 * felt, diffuse: true,
    });
    // Independent of the felt timbre, leave more space between the quiet steps.
    level *= mouseLevel === 1 ? 0.38 : 0.70;
  }
  return render(ctx, layers, level, variation);
}

// The direct click, its reflections and the keyboard share one volume control.
function getOutput(ctx: AudioContext): GainNode {
  if (!output) {
    output = ctx.createGain();
    output.gain.value = volume / GAIN_REF_VOLUME;
    output.connect(ctx.destination);
  }
  return output;
}

let mouseRoom: BiquadFilterNode | undefined;

function getMouseRoom(ctx: AudioContext): BiquadFilterNode {
  if (mouseRoom) return mouseRoom;
  // A shared stereo impulse keeps the initial snap dry. The first desk
  // reflections spread into a dense tail that fades before a tap returns.
  const impulse = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * 0.075), ctx.sampleRate);
  const noise = seededVariation('mouse-room');
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    const first = Math.round(ctx.sampleRate * (0.0045 + channel * 0.0007));
    let energy = 0;
    for (let i = first; i < data.length; i++) {
      const t = (i - first) / ctx.sampleRate;
      data[i] = (noise(1) - 1) * Math.exp(-82 * t);
      energy += data[i] ** 2;
    }
    const gain = 0.48 / Math.sqrt(energy);
    for (let i = first; i < data.length; i++) data[i] *= gain;
    data[first] += 0.19;
    data[first + Math.round(ctx.sampleRate * 0.006)] -= 0.12;
  }
  const room = ctx.createConvolver();
  room.normalize = false;
  room.buffer = impulse;
  room.connect(getOutput(ctx));
  // Soften only the reflections. The direct sound stays full bandwidth.
  mouseRoom = ctx.createBiquadFilter();
  mouseRoom.type = 'lowpass';
  mouseRoom.frequency.value = 3200;
  mouseRoom.Q.value = -3;
  mouseRoom.connect(room);
  return mouseRoom;
}

// Share headroom between overlapping keys. A held modifier stops counting
// once its sound dies out, and a key never competes with its own release.
let keyOutput: GainNode | undefined;
const keyEnds = new Map<string, number>();

function mixKeys(ctx: AudioContext, code: string, end: number): GainNode {
  if (!keyOutput) {
    keyOutput = ctx.createGain();
    keyOutput.connect(getOutput(ctx));
  }
  const now = ctx.currentTime;
  for (const [key, until] of keyEnds) {
    if (until <= now) keyEnds.delete(key);
  }
  keyEnds.set(code, end);
  const gain = keyOutput.gain;
  gain.cancelScheduledValues(now);
  gain.setTargetAtTime(1 / Math.sqrt(keyEnds.size), now, 0.00025);
  const endings = [...keyEnds.values()].sort((a, b) => a - b);
  for (let i = 0; i < endings.length - 1; i++) {
    gain.setTargetAtTime(1 / Math.sqrt(endings.length - i - 1), endings[i], 0.006);
  }
  return keyOutput;
}

function play(ctx: AudioContext, buffer: AudioBuffer, at: number, input: string, button?: MouseButton) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  if (button) {
    // Keep both strokes in the same close stereo position.
    const pan = ctx.createStereoPanner();
    pan.pan.value = button.pan;
    source.connect(pan);
    pan.connect(getOutput(ctx));
    pan.connect(getMouseRoom(ctx));
  } else {
    source.connect(mixKeys(ctx, input, at + buffer.duration));
  }
  source.start(at);
  return source;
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

export function resetInputSounds() {
  awaitingResume.clear();
  pressed.clear();
  keyEnds.clear();
  for (const input of pending.keys()) cancel(input);
}

function startPress(ctx: AudioContext, input: string, button?: MouseButton, delay = 0) {
  const buffer = button ? mouseSound(ctx, false, button) : keySound(ctx, input, false);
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
  const buffer = button ? mouseSound(ctx, true, button) : keySound(ctx, input, true);
  // Trackpads can report both edges in one audio block. Only stretch short
  // taps. A held button stays silent until the actual release.
  const now = ctx.currentTime;
  const at = Math.max(now, start + (button ? 0.080 : 0.030));
  const source = play(ctx, buffer, at, input, button);
  if (at > now) {
    pending.set(input, { at, source });
    source.onended = () => {
      if (pending.get(input)?.source === source) pending.delete(input);
    };
  }
}

// Preview only the input device being used: pointer -> mouse click, keyboard -> key press (released on real keyup).
export function previewSound(masterVolume: boolean, keyCode?: string) {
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

export function installInputSounds(muted: () => boolean) {
  function pointerButton(e: PointerEvent, down: boolean) {
    const button = buttons[e.button];
    if (!button) return;
    const input = `pointer:${e.pointerId}:${e.button}`;
    // The two sound controls play after applying their selected value.
    if (down && e.button === 0 && (e.target as Element | null)?.closest?.('[data-sound-preview]')) return;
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
    if (SLIDER_NAV_KEYS.has(e.key) && (e.target as Element | null)?.closest?.('[data-sound-preview]')) return;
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

export function isSoundEnabled(): boolean {
  return volume > 0;
}

export function soundSettings() {
  return { enabled: volume > 0, keyboard, volume, mouseLevel };
}

function cancelDevice(mouse: boolean) {
  for (const input of [...awaitingResume.keys(), ...pressed.keys(), ...pending.keys()]) {
    if (input.startsWith('pointer:') === mouse) cancel(input);
  }
}

export function setKeyboardSound(value: boolean) {
  keyboard = value;
  saveLevel(KEYBOARD_KEY, Number(value));
  if (!keyboard) {
    keyEnds.clear();
    cancelDevice(false);
  }
  notifyChange();
}

export function setVolume(value: number) {
  if (!Number.isInteger(value) || value < 0 || value > 10) return;
  volume = value;
  saveLevel(VOLUME_KEY, value);
  saveLevel(SOUND_STORAGE_KEY, volume > 0 ? 1 : 0);
  if (!volume) resetInputSounds();
  else getContext();
  if (output) output.gain.setTargetAtTime(volume / GAIN_REF_VOLUME, output.context.currentTime, 0.001);
  notifyChange();
}

export function setMouseLevel(value: number) {
  if (!Number.isInteger(value) || value < 0 || value > MAX_MOUSE_LEVEL) return;
  mouseLevel = value;
  saveLevel(MOUSE_KEY, value);
  if (mouseLevel === 0) cancelDevice(true);
  notifyChange();
}

export function resetSoundSettings() {
  setMouseLevel(DEFAULT_MOUSE_LEVEL);
  setKeyboardSound(true);
  setVolume(DEFAULT_ACTIVE_VOLUME);
}
