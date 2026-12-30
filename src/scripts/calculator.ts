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

const MAX_DIGITS = 11;

function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return 'Error';
  if (Object.is(n, -0)) n = 0;
  const abs = Math.abs(n);
  if (abs !== 0 && (abs >= 1e11 || abs < 1e-6)) {
    return n.toExponential(4).replace(/\.?0+e/, 'e');
  }
  // The keypad accepts 11 digits, including the least significant digit of an integer.
  if (Number.isInteger(n)) return String(n);
  const str = String(Number(n.toPrecision(MAX_DIGITS)));
  return str.length > MAX_DIGITS + 1 ? n.toPrecision(8) : str;
}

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

  let current = '0';
  let accumulator: number | null = null;
  let pendingOp: '+' | '-' | '*' | '/' | null = null;
  let resetNext = false;
  let lastOp: '+' | '-' | '*' | '/' | null = null;
  let lastOperand: number | null = null;
  let errorState = false;

  const keyButtons = new Map<string, HTMLButtonElement>();
  const flashTimers = new Map<string, number>();

  const render = () => {
    display.textContent = errorState ? 'Error' : current;
  };

  const compute = (a: number, b: number, op: '+' | '-' | '*' | '/'): number => {
    switch (op) {
      case '+':
        return a + b;
      case '-':
        return a - b;
      case '*':
        return a * b;
      case '/':
        return b === 0 ? NaN : a / b;
    }
  };

  const clearAll = () => {
    current = '0';
    accumulator = null;
    pendingOp = null;
    resetNext = false;
    lastOp = null;
    lastOperand = null;
    errorState = false;
    render();
  };

  const inputDigit = (d: string) => {
    if (errorState) clearAll();
    if (resetNext) {
      current = d;
      resetNext = false;
    } else if (current === '0') {
      current = d;
    } else if (current.replace('-', '').replace('.', '').length < MAX_DIGITS) {
      current += d;
    }
    render();
  };

  const inputDot = () => {
    if (errorState) clearAll();
    if (resetNext) {
      current = '0.';
      resetNext = false;
    } else if (!current.includes('.')) {
      current += '.';
    }
    render();
  };

  const inputOp = (op: '+' | '-' | '*' | '/') => {
    if (errorState) return;
    const val = parseFloat(current);
    if (pendingOp !== null && !resetNext && accumulator !== null) {
      const res = compute(accumulator, val, pendingOp);
      if (!Number.isFinite(res)) {
        errorState = true;
        render();
        return;
      }
      accumulator = res;
      current = formatNumber(res);
    } else {
      accumulator = val;
    }
    pendingOp = op;
    resetNext = true;
    render();
  };

  const inputEquals = () => {
    if (errorState) return;
    const val = parseFloat(current);
    if (pendingOp !== null && accumulator !== null) {
      const rhs = val;
      const res = compute(accumulator, rhs, pendingOp);
      if (!Number.isFinite(res)) {
        errorState = true;
        render();
        return;
      }
      lastOp = pendingOp;
      lastOperand = rhs;
      accumulator = res;
      current = formatNumber(res);
      pendingOp = null;
      resetNext = true;
      render();
    } else if (lastOp !== null && lastOperand !== null) {
      const res = compute(val, lastOperand, lastOp);
      if (!Number.isFinite(res)) {
        errorState = true;
        render();
        return;
      }
      accumulator = res;
      current = formatNumber(res);
      resetNext = true;
      render();
    }
  };

  const inputBackspace = () => {
    if (errorState) {
      clearAll();
      return;
    }
    if (resetNext) return;
    if (current.length <= 1 || (current.length === 2 && current.startsWith('-'))) {
      current = '0';
    } else {
      current = current.slice(0, -1);
    }
    render();
  };

  const pressKey = (key: string) => {
    if (key === 'C') clearAll();
    else if (key === '=' || key === '=top') inputEquals();
    else if (key === '+' || key === '-' || key === '*' || key === '/') inputOp(key);
    else if (key === '.') inputDot();
    else if (key >= '0' && key <= '9') inputDigit(key);
  };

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
    btn.addEventListener('click', () => pressKey(spec.key));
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

    const k = e.key;
    if (/^[0-9]$/.test(k)) {
      e.preventDefault();
      flashButton(k);
      inputDigit(k);
      return true;
    }
    if (k === '.' || k === ',') {
      e.preventDefault();
      flashButton('.');
      inputDot();
      return true;
    }
    if (k === '+' || k === '-' || k === '*' || k === '/') {
      e.preventDefault();
      flashButton(k);
      inputOp(k);
      return true;
    }
    if (k === '=' || k === 'Enter') {
      e.preventDefault();
      flashButton('=');
      inputEquals();
      return true;
    }
    if (k === 'c' || k === 'C' || k === 'Clear') {
      e.preventDefault();
      flashButton('C');
      clearAll();
      return true;
    }
    if (k === 'Backspace') {
      e.preventDefault();
      inputBackspace();
      return true;
    }
    if (k === 'Escape' && (current !== '0' || accumulator !== null || errorState)) {
      e.preventDefault();
      flashButton('C');
      clearAll();
      return true;
    }
    return false;
  };

  const destroy = () => {
    for (const t of flashTimers.values()) window.clearTimeout(t);
    flashTimers.clear();
  };

  return { root, controller: { handleKeyDown, destroy } };
}
