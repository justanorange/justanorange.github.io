import { trackPointer } from './ui/pointer';
import { createColorWheel } from './display/wheel';
import { hexToRgb, hsvToRgb, normalizeHexInput, rgbToHex, rgbToHsv, type HSV } from './ui/colors';
import { clamp } from './ui/geometry';

// Authentic Macintosh System 7 Color Picker (Color Wheel + Brightness Bar + Swatches + HEX)

export type ColorRole = 'surface' | 'ink';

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

function bindDrag(control: HTMLElement, pick: (event: PointerEvent) => void): void {
  control.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    trackPointer(control, event, pick);
    pick(event);
  });
}

export type RetroColorPickerController = {
  root: HTMLElement;
  sync: (surfaceHex: string, inkHex: string) => void;
};

/** Share a wheel between surface and ink. External sync never emits a user edit. */
export function createRetroColorPicker(options: {
  onChange: (role: ColorRole, hex: string) => void;
  onToggle?: (isOpen: boolean) => void;
}): RetroColorPickerController {
  const root = document.createElement('div');
  root.className = 's7-cp';

  let activeRole: ColorRole | null = null;
  let colors: Record<ColorRole, string> = { surface: '#ebe7dc', ink: '#262627' };
  let hsv: HSV = { h: 42, s: 0.06, v: 0.92 };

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

  const wheel = createColorWheel();
  const { wheelWrap } = wheel;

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

  const emitCurrentColor = () => {
    if (!activeRole) return;
    const [r, g, b] = hsvToRgb(hsv.h, hsv.s, hsv.v);
    const hex = rgbToHex(r, g, b);
    const changed = colors[activeRole] !== hex;
    colors[activeRole] = hex;
    renderState();
    if (changed) options.onChange(activeRole, hex);
  };

  bindDrag(wheelWrap, (event) => {
    hsv = wheel.pick(event.clientX, event.clientY, hsv.v);
    emitCurrentColor();
  });
  bindDrag(valWrap, ({ clientY }) => {
    const rect = valBar.getBoundingClientRect();
    const frac = clamp((clientY - rect.top) / Math.max(1, rect.height), 0, 1);
    hsv = { ...hsv, v: 1 - frac };
    emitCurrentColor();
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
    wheel.draw(hsv);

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
