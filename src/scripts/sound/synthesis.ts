import { keyPerspective } from './perspective';

// Each contact excites a short cluster of resonances. All times below are in ms
// except AudioContext timestamps (seconds).

export const MOUSE_LEVELS = ['Off', 'Soft', 'Medium', 'Loud'] as const;
export const MAX_MOUSE_LEVEL = MOUSE_LEVELS.length - 1;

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

/** Produce a repeatable sequence of multipliers for one key or mouse component. */
export function seededVariation(code: string): (amount: number) => number {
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

/** Render one stroke with repeatable resonances and freshly randomized phases. */
export function keySound(ctx: AudioContext, code: string, up: boolean): AudioBuffer {
  const cap = keyProfile(code);
  const { gain, presence } = keyPerspective(code);
  const pitch = jitter(0.025) * (up ? 1.14 : 1);
  const duration = cap.duration * jitter(0.07) * (up ? 0.69 : 1);
  const layers: Resonance[] = [
    { hz: cap.body * pitch, spread: 0.42, attack: 2.9, duration: duration * 0.72, weight: up ? 0.46 : 0.69 },
    { hz: cap.contact * pitch, spread: 0.54, attack: 2.2, duration: duration * 0.74, weight: 0.76 },
    // Bring out contact noise on closer keys without retuning the resonances.
    { hz: 2740 * pitch, spread: 0.51, attack: 1.6, duration: 17, weight: 0.39 * gain, diffuse: true },
    { hz: 5520 * pitch, spread: 0.49, attack: 1.1, duration: 13, weight: 0.25 * presence, diffuse: true },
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
  return render(ctx, layers, cap.level * gain * jitter(0.08) * (up ? returnLevel : 1), cap.variation);
}

// PointerEvent.button order. All three switches excite the same shell.
export const buttons = [
  { name: 'left',  mask: 1, pan: -0.18, pitch: 0.96, travel: 1.04, shell: 1.12, snap: 0.21, rebound: 0.50, friction: 0.49 },
  { name: 'wheel', mask: 4, pan:  0,    pitch: 0.84, travel: 0.63, shell: 0.75, snap: 0.14, rebound: 0.18, friction: 0.29 },
  { name: 'right', mask: 2, pan:  0.18, pitch: 1.14, travel: 0.91, shell: 0.78, snap: 0.30, rebound: 0.42, friction: 0.32 },
];
export type MouseButton = (typeof buttons)[number];

/** Render one button stroke with the selected damping. */
export function mouseSound(ctx: AudioContext, up: boolean, button: MouseButton, mouseLevel: number): AudioBuffer {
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
