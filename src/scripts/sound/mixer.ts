import { keyPerspective } from './perspective';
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
    pan.pan.value = keyPerspective(input).pan;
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
