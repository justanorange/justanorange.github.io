import { createCalculator } from './calculator/engine';

// Authentic 1984–System 7 Macintosh Calculator Desk Accessory
// Exact 18-key layout (Steve Jobs / Chris Espinosa), left-aligned wide '0',
// bottom-aligned tall '=', instant 1-bit key inversion & 95ms keyboard flash.

export type CalculatorController = {
  handleKeyDown: (e: KeyboardEvent) => boolean;
  destroy: () => void;
};

type KeySpec = {
  key: string;
  label: string;
  aria: string;
  className?: string;
};

const CALC_KEYS: KeySpec[] = [
  { key: 'C', label: 'C', aria: 'Clear' },
  { key: '=top', label: '=', aria: 'Equals' },
  { key: '/', label: '/', aria: 'Divide' },
  { key: '*', label: '*', aria: 'Multiply' },
  { key: '7', label: '7', aria: '7' },
  { key: '8', label: '8', aria: '8' },
  { key: '9', label: '9', aria: '9' },
  { key: '-', label: '-', aria: 'Subtract' },
  { key: '4', label: '4', aria: '4' },
  { key: '5', label: '5', aria: '5' },
  { key: '6', label: '6', aria: '6' },
  { key: '+', label: '+', aria: 'Add' },
  { key: '1', label: '1', aria: '1' },
  { key: '2', label: '2', aria: '2' },
  { key: '3', label: '3', aria: '3' },
  { key: '=', label: '=', aria: 'Equals', className: 's7-calc-key--tall' },
  { key: '0', label: '0', aria: '0', className: 's7-calc-key--wide' },
  { key: '.', label: '.', aria: 'Decimal point' },
];

/** Bind pointer and keyboard input to one engine. Destroy cancels pending key flashes. */
export function buildCalculatorContent(): { root: HTMLElement; controller: CalculatorController } {
  const root = document.createElement('div');
  root.className = 's7-calc-body';

  const display = document.createElement('div');
  display.className = 's7-calc-display';
  display.setAttribute('role', 'status');
  display.setAttribute('aria-live', 'polite');
  display.textContent = '0';

  const keypad = document.createElement('div');
  keypad.className = 's7-calc-keypad';

  const calculator = createCalculator((text) => {
    display.textContent = text;
  });
  const keyButtons = new Map<string, HTMLButtonElement>();
  const flashTimers = new Map<string, number>();

  const flashButton = (key: string) => {
    const btn = keyButtons.get(key);
    if (!btn) return;
    btn.classList.add('is-pressed');
    const prev = flashTimers.get(key);
    if (prev !== undefined) window.clearTimeout(prev);
    const t = window.setTimeout(() => {
      btn.classList.remove('is-pressed');
      flashTimers.delete(key);
    }, 95);
    flashTimers.set(key, t);
  };

  for (const spec of CALC_KEYS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = spec.className ? `s7-calc-key ${spec.className}` : 's7-calc-key';
    btn.textContent = spec.label;
    btn.setAttribute('aria-label', spec.aria);
    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      btn.classList.add('is-pressed');
    });
    const clearPress = () => btn.classList.remove('is-pressed');
    btn.addEventListener('pointerup', clearPress);
    btn.addEventListener('pointerleave', clearPress);
    btn.addEventListener('pointercancel', clearPress);
    btn.addEventListener('click', () => calculator.pressKey(spec.key));
    keyButtons.set(spec.key, btn);
    keypad.appendChild(btn);
  }

  root.append(display, keypad);

  const handleKeyDown = (e: KeyboardEvent): boolean => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(display.textContent ?? '0').catch(() => {});
      }
      return true;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return false;

    let key = e.key;
    if (key === ',') key = '.';
    if (key === 'Enter') key = '=';
    if (key === 'c' || key === 'Clear' || (key === 'Escape' && calculator.canClear())) key = 'C';
    if (!keyButtons.has(key) && key !== 'Backspace') return false;
    e.preventDefault();
    flashButton(key);
    calculator.pressKey(key);
    return true;
  };

  const destroy = () => {
    for (const t of flashTimers.values()) window.clearTimeout(t);
    flashTimers.clear();
  };

  return { root, controller: { handleKeyDown, destroy } };
}
