import { DEFAULT_PALETTE, PALETTE_PRESETS } from '../../data/palettes';
import { createRetroColorPicker, type RetroColorPickerController } from '../color-picker';
import { palette, selectAppearance, selectPreset, setCustomColor } from './palette';
import { isDarkHex } from '../ui/colors';
import { triggerButtonWithPress } from '../ui/motion';
import { smoothScrollBy } from '../ui/scrollbar';
import type { WindowRecord } from '../windows/types';

/** Reflect the current palette in an open panel without emitting another change. */
export function syncDisplayWindow(win: WindowRecord | undefined): void {
  if (!win) return;
  const dark = isDarkHex(palette.surface);
  for (const btn of Array.from(win.el.querySelectorAll<HTMLButtonElement>('.display-mode-btn'))) {
    const active = (btn.dataset.mode === 'dark') === dark;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
  for (const btn of Array.from(win.el.querySelectorAll<HTMLButtonElement>('.display-preset'))) {
    const active = btn.dataset.presetId === palette.id;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
  win.colorPicker?.sync(palette.surface, palette.ink);
}

/** Keep picker expansion and scrolling scoped to the owning viewport. */
export function buildDisplayPanel(
  viewport: HTMLElement,
  syncScroll: () => void,
  close: () => void,
): { body: HTMLElement; picker: RetroColorPickerController } {
  const body = document.createElement('div');
  body.className = 's7-window-body';
  body.innerHTML = `
    <div class="display-label">Appearance</div>
    <div class="display-mode-group" role="group" aria-label="Appearance mode">
      <button type="button" class="display-mode-btn" data-mode="light" aria-pressed="false">Light</button>
      <button type="button" class="display-mode-btn" data-mode="dark" aria-pressed="false">Dark</button>
    </div>
    <div class="display-label">Presets</div>
    <div class="display-presets" role="group" aria-label="Color presets"></div>
    <div class="display-label">Custom colors</div>
    <div class="display-custom-host"></div>
    <div class="display-actions">
      <button type="button" class="s7-btn" data-role="reset">Reset</button>
      <button type="button" class="s7-btn s7-btn-default" data-role="done">Close</button>
    </div>
  `;
  for (const mode of ['light', 'dark'] as const) {
    body.querySelector('[data-mode="' + mode + '"]')?.addEventListener('click', () => selectAppearance(mode));
  }
  const presetsEl = body.querySelector('.display-presets')!;
  for (const preset of PALETTE_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'display-preset';
    btn.dataset.presetId = preset.id;
    btn.innerHTML = `<span class="display-swatch" style="background:${preset.surface}"><span class="display-swatch-ink" style="background:${preset.ink}"></span></span><span class="display-preset-name">${preset.label}</span>`;
    btn.addEventListener('click', () => selectPreset(preset));
    presetsEl.appendChild(btn);
  }
  const picker = createRetroColorPicker({
    onChange: setCustomColor,
    onToggle: (isOpen) => {
      requestAnimationFrame(() => {
        if (!viewport.isConnected) return;
        syncScroll();
        if (isOpen) {
          const maxScroll = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
          const triggersTop =
            picker.root.getBoundingClientRect().top - viewport.getBoundingClientRect().top + viewport.scrollTop;
          const targetTop = Math.min(Math.max(0, triggersTop - 12), maxScroll);
          const delta = targetTop - viewport.scrollTop;
          if (delta > 0) smoothScrollBy(viewport, delta, 180);
        }
      });
    },
  });
  body.querySelector('.display-custom-host')!.appendChild(picker.root);
  const reset = body.querySelector<HTMLButtonElement>('[data-role="reset"]')!;
  const done = body.querySelector<HTMLButtonElement>('[data-role="done"]')!;
  reset.addEventListener('click', () => triggerButtonWithPress(reset, () => selectPreset(DEFAULT_PALETTE)));
  done.addEventListener('click', () => triggerButtonWithPress(done, close));
  return { body, picker };
}
