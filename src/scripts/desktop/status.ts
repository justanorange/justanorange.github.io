import { MENU_ICONS } from '../../data/icons';
import { soundBtn } from './icons';
import { syncSoundPanel } from '../sound-panel';
import { isSoundEnabled, onSoundChange } from '../sound';
import { closeAllMenus } from '../ui/menus';
import { activeId, closeWindow, openWindow, windows } from '../windows/manager';

const clockEl = document.getElementById('menu-clock')!;

let showClockDate = false;

function syncSoundChrome(): void {
  const on = isSoundEnabled();
  if (soundBtn) {
    soundBtn.innerHTML = on ? MENU_ICONS.speakerOn : MENU_ICONS.speakerOff;
    soundBtn.title = on ? 'Sound: On (click to open Sound)' : 'Sound: Off (click to open Sound)';
    soundBtn.setAttribute('aria-label', on ? 'Sound settings (sound on)' : 'Sound settings (muted)');
  }
  const soundWin = windows.find((w) => w.id === 'sound');
  if (soundWin) syncSoundPanel(soundWin.el);
}

function updateClock(): void {
  const now = new Date();
  if (showClockDate) {
    clockEl.textContent = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    return;
  }
  const h24 = now.getHours();
  const h12 = h24 % 12 || 12;
  const mm = String(now.getMinutes()).padStart(2, '0');
  clockEl.textContent = `${h12}:${mm} ${h24 < 12 ? 'AM' : 'PM'}`;
}

function scheduleClock(): void {
  updateClock();
  const now = new Date();
  const delay = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;
  window.setTimeout(scheduleClock, delay);
}

/** Bind the clock and speaker once per document so they survive desktop restarts. */
export function installStatusItems(): void {
  soundBtn?.addEventListener('click', () => {
    closeAllMenus();
    if (activeId === 'sound') closeWindow('sound');
    else openWindow('sound');
  });

  onSoundChange(syncSoundChrome);
  syncSoundChrome();

  clockEl.addEventListener('click', () => {
    closeAllMenus();
    showClockDate = !showClockDate;
    updateClock();
  });

  scheduleClock();
}
