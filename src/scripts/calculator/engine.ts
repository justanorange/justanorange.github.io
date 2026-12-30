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

type Operator = '+' | '-' | '*' | '/';

/** Keep arithmetic and repeated equals local to one keypad. Publish display text after input. */
export function createCalculator(onDisplay: (text: string) => void): {
  pressKey: (key: string) => void;
  canClear: () => boolean;
} {
  let current = '0';
  let accumulator: number | null = null;
  let pendingOp: Operator | null = null;
  let resetNext = false;
  let lastOp: Operator | null = null;
  let lastOperand: number | null = null;
  let errorState = false;

  const render = () => {
    onDisplay(errorState ? 'Error' : current);
  };

  const compute = (a: number, b: number, op: Operator): number => {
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

  const inputOp = (op: Operator) => {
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
    if (key === 'Backspace') inputBackspace();
    else if (key === 'C') clearAll();
    else if (key === '=' || key === '=top') inputEquals();
    else if (key === '+' || key === '-' || key === '*' || key === '/') inputOp(key);
    else if (key === '.') inputDot();
    else if (key >= '0' && key <= '9') inputDigit(key);
  };

  return {
    pressKey,
    canClear: () => current !== '0' || accumulator !== null || errorState,
  };
}
