import { closeAllMenus } from './menus';
import { triggerButtonWithPress } from './motion';

export let activeAlertEl: HTMLDivElement | null = null;
let alertTrigger: HTMLElement | null = null;

const ALERT_STOP_SVG = `<svg viewBox="0 0 36 36" width="36" height="36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <polygon points="11,2 25,2 34,11 34,25 25,34 11,34 2,25 2,11" fill="var(--ink)"/>
  <polygon points="12.2,4.5 23.8,4.5 31.5,12.2 31.5,23.8 23.8,31.5 12.2,31.5 4.5,23.8 4.5,12.2" fill="var(--surface)" stroke="var(--ink)" stroke-width="1"/>
  <rect x="16.2" y="9" width="3.6" height="12" fill="var(--ink)"/>
  <rect x="16.2" y="23.5" width="3.6" height="3.6" fill="var(--ink)"/>
</svg>`;

/** Return focus to the control that opened the alert if it still exists. */
export function closeSystemAlert(): void {
  if (activeAlertEl) {
    activeAlertEl.remove();
    activeAlertEl = null;
    alertTrigger?.focus({ preventScroll: true });
    alertTrigger = null;
  }
}

/** Replace the current modal and display the message as plain text. */
export function showSystemAlert(message: string): void {
  closeAllMenus();
  closeSystemAlert();

  const backdrop = document.createElement('div');
  backdrop.className = 's7-alert-backdrop';
  backdrop.setAttribute('role', 'alertdialog');
  backdrop.setAttribute('aria-modal', 'true');

  const box = document.createElement('div');
  box.className = 's7-alert-box';

  const row = document.createElement('div');
  row.className = 's7-alert-row';
  const icon = document.createElement('span');
  icon.className = 's7-alert-icon';
  icon.innerHTML = ALERT_STOP_SVG;
  const msg = document.createElement('p');
  msg.className = 's7-alert-msg';
  msg.id = 's7-alert-msg';
  backdrop.setAttribute('aria-labelledby', msg.id);
  msg.textContent = message;
  row.append(icon, msg);

  const actions = document.createElement('div');
  actions.className = 's7-actions';
  const okBtn = document.createElement('button');
  okBtn.type = 'button';
  okBtn.className = 's7-btn s7-btn-default';
  okBtn.textContent = 'OK';
  okBtn.addEventListener('click', () => triggerButtonWithPress(okBtn, closeSystemAlert));
  actions.appendChild(okBtn);

  box.append(row, actions);
  backdrop.appendChild(box);

  // Clicking outside a System 7 modal alert shakes the box for attention
  backdrop.addEventListener('pointerdown', (e) => {
    if (e.target === backdrop) {
      box.classList.remove('is-shake');
      void box.offsetWidth;
      box.classList.add('is-shake');
    }
  });

  document.body.appendChild(backdrop);
  alertTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  activeAlertEl = backdrop;
  okBtn.focus();
}
