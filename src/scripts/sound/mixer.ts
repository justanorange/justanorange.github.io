import { seededVariation, type MouseButton } from './synthesis';

const GAIN_REF_VOLUME = 8;

let output: GainNode | undefined;
let gainLevel = 0;

/** Remember volume before audio starts and ramp changes on the live master output. */
export function updateGain(volume: number): void {
  gainLevel = volume / GAIN_REF_VOLUME;
  if (output) output.gain.setTargetAtTime(gainLevel, output.context.currentTime, 0.001);
}

// The direct click, its reflections and the keyboard share one volume control.
function getOutput(ctx: AudioContext): GainNode {
  if (!output) {
    output = ctx.createGain();
    output.gain.value = gainLevel;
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

// Physical horizontal offsets centered between left/right home hands (G/H, T/Y, B/N).
const KEY_ROWS: readonly { center: number; halfSpan: number; keys: readonly string[] }[] = [
  { center: 6, halfSpan: 6.5, keys: ['Escape', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'] },
  { center: 6.5, halfSpan: 6.5, keys: ['Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'Backspace'] },
  { center: 5.5, halfSpan: 6.5, keys: ['Tab', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight', 'Backslash'] },
  { center: 5.5, halfSpan: 6.5, keys: ['CapsLock', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', 'Enter'] },
  { center: 5.5, halfSpan: 6.0, keys: ['ShiftLeft', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash', 'ShiftRight'] },
];

const MAX_KEY_PAN = 0.40;

const KEY_PAN = new Map<string, number>([
  ['ControlLeft', -0.38],
  ['AltLeft', -0.28],
  ['MetaLeft', -0.18],
  ['IntlBackslash', -0.34],
  ['Space', 0],
  ['MetaRight', 0.18],
  ['AltRight', 0.28],
  ['ContextMenu', 0.34],
  ['ControlRight', 0.38],
  ['ArrowLeft', 0.36],
  ['ArrowUp', 0.38],
  ['ArrowDown', 0.38],
  ['ArrowRight', 0.42],
]);

for (const row of KEY_ROWS) {
  row.keys.forEach((code, i) => {
    const pan = Math.max(-1, Math.min(1, (i - row.center) / row.halfSpan)) * MAX_KEY_PAN;
    KEY_PAN.set(code, pan);
  });
}

function keyPan(code: string): number {
  const exact = KEY_PAN.get(code);
  if (exact !== undefined) return exact;
  if (code.startsWith('Numpad')) return 0.44;
  if (/^(Insert|Delete|Home|End|PageUp|PageDown)$/.test(code)) return 0.38;
  return 0;
}

/** Schedule a stroke at an AudioContext time in seconds and return its cancellable source. */
export function play(ctx: AudioContext, buffer: AudioBuffer, at: number, input: string, button?: MouseButton): AudioBufferSourceNode {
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
    const pan = ctx.createStereoPanner();
    pan.pan.value = keyPan(input);
    source.connect(pan);
    pan.connect(mixKeys(ctx, input, at + buffer.duration));
  }
  source.start(at);
  return source;
}

/** Stop counting prior keys when computing headroom for the next stroke. */
export function clearKeyMix(): void {
  keyEnds.clear();
}
