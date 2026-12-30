// Authentic Macintosh System 7 Color Picker (Color Wheel + Brightness Bar + Swatches + HEX)

export type ColorRole = 'surface' | 'ink';

type HSV = { h: number; s: number; v: number };

const WHEEL_SIZE = 128;
const WHEEL_RADIUS = WHEEL_SIZE / 2 - 2;

// Authentic Macintosh System 7 16-color QuickDraw palette
const CLASSIC_SWATCHES: Array<{ label: string; hex: string }> = [
  { label: 'White', hex: '#ffffff' },
  { label: 'Paper', hex: '#ebe7dc' },
  { label: 'Yellow', hex: '#fcf305' },
  { label: 'Orange', hex: '#ff6402' },
  { label: 'Red', hex: '#dd0806' },
  { label: 'Magenta', hex: '#f20884' },
  { label: 'Purple', hex: '#4600a5' },
  { label: 'Blue', hex: '#0000d4' },
  { label: 'Cyan', hex: '#02abea' },
  { label: 'Green', hex: '#1fb714' },
  { label: 'Dark Green', hex: '#006411' },
  { label: 'Tan', hex: '#90713a' },
  { label: 'Brown', hex: '#562c05' },
  { label: 'Silver', hex: '#c0c0c0' },
  { label: 'Charcoal', hex: '#555555' },
  { label: 'Black', hex: '#000000' },
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function hexToRgb(hex: string): [number, number, number] {
  const safe = normalizeHexInput(hex) ?? '#000000';
  const h = safe.slice(1);
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToHsv(r: number, g: number, b: number): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function normalizeHexInput(raw: string): string | null {
  const clean = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toLowerCase()}`;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const [a, b, c] = clean.toLowerCase();
    return `#${a}${a}${b}${b}${c}${c}`;
  }
  return null;
}

export type RetroColorPickerController = {
  root: HTMLElement;
  sync: (surfaceHex: string, inkHex: string) => void;
};

export function createRetroColorPicker(options: {
  onChange: (role: ColorRole, hex: string) => void;
  onToggle?: (isOpen: boolean) => void;
}): RetroColorPickerController {
  const root = document.createElement('div');
  root.className = 's7-cp';

  let activeRole: ColorRole | null = null;
  let colors: Record<ColorRole, string> = { surface: '#ebe7dc', ink: '#262627' };
  let hsv: HSV = { h: 42, s: 0.06, v: 0.92 };
  let wheelDrawn = false;

  // Role trigger buttons (Surface / Ink)
  const triggersRow = document.createElement('div');
  triggersRow.className = 'display-custom';

  const makeTrigger = (role: ColorRole, label: string) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'display-field';
    btn.dataset.role = role;
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = `
      <span class="display-field-name">${label}</span>
      <span class="display-field-chip">
        <span class="display-field-swatch" data-swatch="${role}"></span>
        <span class="display-field-hex" data-hex="${role}"></span>
      </span>
    `;
    btn.addEventListener('click', () => {
      if (activeRole === role) {
        activeRole = null;
      } else {
        activeRole = role;
        const [r, g, b] = hexToRgb(colors[role]);
        hsv = rgbToHsv(r, g, b);
      }
      renderState();
      options.onToggle?.(activeRole !== null);
    });
    return btn;
  };

  const surfaceBtn = makeTrigger('surface', 'Surface');
  const inkBtn = makeTrigger('ink', 'Ink');
  triggersRow.append(surfaceBtn, inkBtn);

  // Expandable System 7 Color Picker panel
  const panel = document.createElement('div');
  panel.className = 's7-cp-panel';
  panel.hidden = true;

  const panelHead = document.createElement('div');
  panelHead.className = 's7-cp-head';
  const panelTitle = document.createElement('span');
  panelTitle.className = 's7-cp-title';
  const closePanelBtn = document.createElement('button');
  closePanelBtn.type = 'button';
  closePanelBtn.className = 's7-cp-close';
  closePanelBtn.setAttribute('aria-label', 'Close color picker');
  closePanelBtn.textContent = '×';
  closePanelBtn.addEventListener('click', () => {
    activeRole = null;
    renderState();
    options.onToggle?.(false);
  });
  panelHead.append(panelTitle, closePanelBtn);

  const mainRow = document.createElement('div');
  mainRow.className = 's7-cp-main';

  // Classic Macintosh Color Wheel
  const wheelWrap = document.createElement('div');
  wheelWrap.className = 's7-cp-wheel-wrap';
  const wheelCanvas = document.createElement('canvas');
  wheelCanvas.className = 's7-cp-wheel';
  wheelCanvas.width = WHEEL_SIZE;
  wheelCanvas.height = WHEEL_SIZE;
  const wheelCtx = wheelCanvas.getContext('2d');
  const wheelCross = document.createElement('div');
  wheelCross.className = 's7-cp-crosshair';
  wheelWrap.append(wheelCanvas, wheelCross);

  // Vertical Brightness (Value) slider
  const valWrap = document.createElement('div');
  valWrap.className = 's7-cp-val-wrap';
  valWrap.setAttribute('role', 'slider');
  valWrap.setAttribute('aria-label', 'Brightness');
  valWrap.setAttribute('aria-orientation', 'vertical');
  valWrap.setAttribute('aria-valuemin', '0');
  valWrap.setAttribute('aria-valuemax', '100');
  valWrap.tabIndex = 0;
  const valBar = document.createElement('div');
  valBar.className = 's7-cp-val-bar';
  const valThumb = document.createElement('div');
  valThumb.className = 's7-cp-val-thumb';
  valWrap.append(valBar, valThumb);

  // Readout column: HEX input and RGB values
  const infoCol = document.createElement('div');
  infoCol.className = 's7-cp-info';

  const hexLabel = document.createElement('label');
  hexLabel.className = 's7-cp-hex-wrap';
  const hexTag = document.createElement('span');
  hexTag.className = 's7-cp-tag';
  hexTag.textContent = 'HEX';
  const hexInput = document.createElement('input');
  hexInput.type = 'text';
  hexInput.className = 's7-cp-hex-input';
  hexInput.maxLength = 7;
  hexInput.spellcheck = false;
  hexInput.autocomplete = 'off';
  hexInput.setAttribute('aria-label', 'Hex color code');
  hexLabel.append(hexTag, hexInput);

  const rgbReadout = document.createElement('div');
  rgbReadout.className = 's7-cp-rgb';
  const rgbR = document.createElement('span');
  const rgbG = document.createElement('span');
  const rgbB = document.createElement('span');
  rgbReadout.append(rgbR, rgbG, rgbB);

  infoCol.append(hexLabel, rgbReadout);
  mainRow.append(wheelWrap, valWrap, infoCol);

  // Classic swatches strip
  const swatchesEl = document.createElement('div');
  swatchesEl.className = 's7-cp-swatches';
  const swatchBtns: Array<{ hex: string; btn: HTMLButtonElement }> = [];
  for (const sw of CLASSIC_SWATCHES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 's7-cp-swatch';
    btn.style.background = sw.hex;
    btn.title = `${sw.label} (${sw.hex.toUpperCase()})`;
    btn.setAttribute('aria-label', `${sw.label} ${sw.hex}`);
    btn.addEventListener('click', () => {
      if (!activeRole) return;
      const [r, g, b] = hexToRgb(sw.hex);
      hsv = rgbToHsv(r, g, b);
      emitCurrentColor();
    });
    swatchesEl.appendChild(btn);
    swatchBtns.push({ hex: sw.hex.toLowerCase(), btn });
  }

  panel.append(panelHead, mainRow, swatchesEl);
  root.append(triggersRow, panel);

  const drawWheel = () => {
    if (!wheelCtx || wheelDrawn) return;
    wheelDrawn = true;

    const img = wheelCtx.createImageData(WHEEL_SIZE, WHEEL_SIZE);
    const data = img.data;
    const cx = WHEEL_SIZE / 2;
    const cy = WHEEL_SIZE / 2;

    for (let y = 0; y < WHEEL_SIZE; y++) {
      for (let x = 0; x < WHEEL_SIZE; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.hypot(dx, dy);
        const idx = (y * WHEEL_SIZE + x) * 4;
        if (dist <= WHEEL_RADIUS + 0.5) {
          const s = clamp(dist / WHEEL_RADIUS, 0, 1);
          let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
          if (angle < 0) angle += 360;
          const [r, g, b] = hsvToRgb(angle, s, 1);
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = dist > WHEEL_RADIUS - 0.5 ? Math.round((WHEEL_RADIUS + 0.5 - dist) * 255) : 255;
        } else {
          data[idx + 3] = 0;
        }
      }
    }
    wheelCtx.putImageData(img, 0, 0);
  };

  const emitCurrentColor = () => {
    if (!activeRole) return;
    const [r, g, b] = hsvToRgb(hsv.h, hsv.s, hsv.v);
    const hex = rgbToHex(r, g, b);
    const changed = colors[activeRole] !== hex;
    colors[activeRole] = hex;
    renderState();
    if (changed) options.onChange(activeRole, hex);
  };

  const pickWheelAt = (clientX: number, clientY: number) => {
    const rect = wheelCanvas.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = (Math.min(rect.width, rect.height) / 2) * (WHEEL_RADIUS / (WHEEL_SIZE / 2));
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const s = clamp(dist / Math.max(1, radius), 0, 1);
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angle < 0) angle += 360;
    const nextV = hsv.v === 0 ? 0.5 : hsv.v;
    hsv = { h: angle, s, v: nextV };
    emitCurrentColor();
  };

  wheelWrap.addEventListener('pointerdown', (e) => {
    if (!activeRole || (e.button !== 0 && e.pointerType === 'mouse')) return;
    e.preventDefault();
    try {
      wheelWrap.setPointerCapture(e.pointerId);
    } catch {}
    pickWheelAt(e.clientX, e.clientY);

    const onMove = (ev: PointerEvent) => pickWheelAt(ev.clientX, ev.clientY);
    const onUp = () => {
      wheelWrap.removeEventListener('pointermove', onMove);
      wheelWrap.removeEventListener('pointerup', onUp);
      wheelWrap.removeEventListener('pointercancel', onUp);
      wheelWrap.removeEventListener('lostpointercapture', onUp);
    };
    wheelWrap.addEventListener('pointermove', onMove);
    wheelWrap.addEventListener('pointerup', onUp);
    wheelWrap.addEventListener('pointercancel', onUp);
    wheelWrap.addEventListener('lostpointercapture', onUp);
  });

  const pickValueAt = (clientY: number) => {
    const rect = valBar.getBoundingClientRect();
    const frac = clamp((clientY - rect.top) / Math.max(1, rect.height), 0, 1);
    hsv = { ...hsv, v: 1 - frac };
    emitCurrentColor();
  };

  valWrap.addEventListener('pointerdown', (e) => {
    if (!activeRole || (e.button !== 0 && e.pointerType === 'mouse')) return;
    e.preventDefault();
    try {
      valWrap.setPointerCapture(e.pointerId);
    } catch {}
    pickValueAt(e.clientY);

    const onMove = (ev: PointerEvent) => pickValueAt(ev.clientY);
    const onUp = () => {
      valWrap.removeEventListener('pointermove', onMove);
      valWrap.removeEventListener('pointerup', onUp);
      valWrap.removeEventListener('pointercancel', onUp);
      valWrap.removeEventListener('lostpointercapture', onUp);
    };
    valWrap.addEventListener('pointermove', onMove);
    valWrap.addEventListener('pointerup', onUp);
    valWrap.addEventListener('pointercancel', onUp);
    valWrap.addEventListener('lostpointercapture', onUp);
  });

  valWrap.addEventListener('keydown', (e) => {
    if (!activeRole) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      hsv = { ...hsv, v: clamp(hsv.v + 0.05, 0, 1) };
      emitCurrentColor();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      hsv = { ...hsv, v: clamp(hsv.v - 0.05, 0, 1) };
      emitCurrentColor();
    }
  });

  const commitHexInput = () => {
    if (!activeRole) return;
    const normalized = normalizeHexInput(hexInput.value);
    if (!normalized) {
      hexInput.value = colors[activeRole].toUpperCase();
      return;
    }
    const [r, g, b] = hexToRgb(normalized);
    hsv = rgbToHsv(r, g, b);
    hexInput.value = normalized.toUpperCase();
    emitCurrentColor();
  };

  hexInput.addEventListener('change', commitHexInput);
  hexInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitHexInput();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (activeRole) hexInput.value = colors[activeRole].toUpperCase();
      hexInput.blur();
    }
  });

  const renderState = () => {
    for (const [role, btn] of [
      ['surface', surfaceBtn],
      ['ink', inkBtn],
    ] as const) {
      const isOpen = activeRole === role;
      btn.classList.toggle('is-active', isOpen);
      btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      const sw = btn.querySelector<HTMLElement>(`[data-swatch="${role}"]`);
      const hx = btn.querySelector<HTMLElement>(`[data-hex="${role}"]`);
      if (sw) sw.style.background = colors[role];
      if (hx) hx.textContent = colors[role].toUpperCase();
    }

    panel.hidden = activeRole === null;
    if (!activeRole) return;

    const currentHex = colors[activeRole];
    const [r, g, b] = hexToRgb(currentHex);
    panelTitle.textContent = activeRole === 'surface' ? 'Surface Color' : 'Ink Color';

    drawWheel();

    // Position crosshair on wheel
    const rad = (hsv.h * Math.PI) / 180;
    const px = WHEEL_SIZE / 2 + Math.cos(rad) * hsv.s * WHEEL_RADIUS;
    const py = WHEEL_SIZE / 2 + Math.sin(rad) * hsv.s * WHEEL_RADIUS;
    wheelCross.style.left = `${(px / WHEEL_SIZE) * 100}%`;
    wheelCross.style.top = `${(py / WHEEL_SIZE) * 100}%`;

    // Update brightness bar gradient & thumb
    const [fr, fg, fb] = hsvToRgb(hsv.h, hsv.s, 1);
    valBar.style.background = `linear-gradient(to bottom, ${rgbToHex(fr, fg, fb)} 0%, #000000 100%)`;
    valThumb.style.top = `${((1 - hsv.v) * 100).toFixed(1)}%`;
    valWrap.setAttribute('aria-valuenow', String(Math.round(hsv.v * 100)));

    // Update hex and RGB
    if (document.activeElement !== hexInput) {
      hexInput.value = currentHex.toUpperCase();
    }
    rgbR.textContent = `R ${r}`;
    rgbG.textContent = `G ${g}`;
    rgbB.textContent = `B ${b}`;

    const lower = currentHex.toLowerCase();
    for (const item of swatchBtns) {
      item.btn.classList.toggle('is-active', item.hex === lower);
    }
  };

  const sync = (surfaceHex: string, inkHex: string) => {
    colors = { surface: surfaceHex, ink: inkHex };
    if (activeRole) {
      const [cr, cg, cb] = hexToRgb(colors[activeRole]);
      const [hr, hg, hb] = hsvToRgb(hsv.h, hsv.s, hsv.v);
      // Only overwrite hsv if external change (e.g., preset click or reset)
      if (Math.abs(cr - hr) > 2 || Math.abs(cg - hg) > 2 || Math.abs(cb - hb) > 2) {
        hsv = rgbToHsv(cr, cg, cb);
      }
    }
    renderState();
  };

  renderState();
  return { root, sync };
}
