// Distances in key pitches. The listener faces the middle of a laptop, above
// and in front of the space bar. Depth runs from the front row (0) to Esc (5).
const EAR_HEIGHT = 16;
const FRONT_DISTANCE = 17;
const HALF_WIDTH = 7.5;
const ESC_WIDTH = 1.5;
const ESC_X = -HALF_WIDTH + ESC_WIDTH / 2;
const ESC_PAN = -0.4 * 6 / 6.5; // Preserve the original stereo position of Esc.

function distance(x: number, depth: number): number {
  return Math.hypot(x, FRONT_DISTANCE + depth, EAR_HEIGHT);
}

const referenceDistance = distance(ESC_X, 5);

function project(x: number, depth: number) {
  const proximity = referenceDistance / distance(x, depth);
  return {
    // Lateral component of the direction to the key, calibrated at Esc.
    pan: ESC_PAN * (x / ESC_X) * proximity,
    // Keep the level change below 1 dB across the laptop keyboard.
    gain: Math.sqrt(proximity),
    presence: proximity,
  };
}

const keys = new Map<string, ReturnType<typeof project>>();

// Each main row spans 15 units. Keep the acoustic center between the hands
// (T/Y, G/H, B/N) while accounting for wide keycaps at the ends of each row.
function row(depth: number, center: number, caps: (string | [string, number])[]) {
  let left = 0;
  for (const cap of caps) {
    const [code, width] = typeof cap === 'string' ? [cap, 1] : cap;
    const offset = left + width / 2 - center;
    const span = offset < 0 ? center : 2 * HALF_WIDTH - center;
    keys.set(code, project(HALF_WIDTH * offset / span, depth));
    left += width;
  }
}

row(5, 7.5, [['Escape', ESC_WIDTH], 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', ['Power', 1.5]]);
row(4, 7, ['Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', ['Backspace', 2]]);
row(3, 6.5, [['Tab', 1.5], 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight', ['Backslash', 1.5]]);
row(2, 6.75, [['CapsLock', 1.75], 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', ['Enter', 2.25]]);
row(1, 7.25, [['ShiftLeft', 2.25], 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash', ['ShiftRight', 2.75]]);

// The bottom row varies by layout. The two half-height arrows share a column.
for (const [code, x] of Object.entries({
  ControlLeft: -6, AltLeft: -5, MetaLeft: -3.75, Space: 0, ' ': 0,
  MetaRight: 3.25, AltRight: 4.25, ContextMenu: 5.25, ControlRight: 6.25,
  ArrowLeft: 5, ArrowDown: 6, ArrowRight: 7,
})) {
  keys.set(code, project(x, 0));
}
keys.set('ArrowUp', project(6, 0.5));
keys.set('IntlBackslash', project(-5.5, 1));

// External navigation and keypad clusters sit just beyond the laptop layout.
const navigation = project(7, 3);
const numpad = project(8, 2);
const neutral = { pan: 0, gain: 1, presence: 1 };

export function keyPerspective(code: string) {
  const key = keys.get(code);
  if (key) return key;
  if (code.startsWith('Numpad')) return numpad;
  if (/^(Insert|Delete|Home|End|PageUp|PageDown)$/.test(code)) return navigation;
  return neutral;
}
