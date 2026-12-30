import { isPageId } from '../../data/desktop';
import { parseBrowserHash } from '../macweb/urls';
import { installInputSounds, resetInputSounds } from '../sound';
import { prefersReducedMotion } from '../ui/motion';
import { setShaded } from '../windows/layout';
import { activeId, invalidatePendingOpens, openWindow, setActiveWindow, windows } from '../windows/manager';

const BOOT_HAPPY_MAC_MS = 230;
const BOOT_EXT_STEP_MS = 135;
const BOOT_MS = 1520;

export const bootSplash = document.getElementById('boot-splash')!;

let bootTimer: number | null = null;
let bootExtTimers: number[] = [];
let booted = false;

function openFromHashOrDefault(): void {
  const rawHash = window.location.hash;
  const parsedBrowser = parseBrowserHash(rawHash);
  if (parsedBrowser.isBrowser) {
    openWindow('browser', true, parsedBrowser.url, false);
    return;
  }
  const hash = rawHash.replace(/^#/, '').toLowerCase();
  if (isPageId(hash)) {
    openWindow(hash, true);
  } else {
    openWindow('about', true);
  }
}

function clearBootTimers(): void {
  if (bootTimer !== null) {
    window.clearTimeout(bootTimer);
    bootTimer = null;
  }
  for (const t of bootExtTimers) window.clearTimeout(t);
  bootExtTimers = [];
}

/** Skip remaining stages and open the requested route exactly once. */
export function finishBoot(): void {
  clearBootTimers();
  bootSplash.hidden = true;
  if (!booted) {
    booted = true;
    openFromHashOrDefault();
  }
}

/** Replay the splash without reinstalling document listeners or resetting preferences. */
export function startBoot(): void {
  resetInputSounds();
  clearBootTimers();
  booted = false;
  if (prefersReducedMotion()) {
    finishBoot();
    return;
  }
  const extIcons = Array.from(bootSplash.querySelectorAll<HTMLElement>('.boot-ext-icon'));
  const progressFill = document.getElementById('boot-progress-fill');
  for (const icon of extIcons) icon.classList.remove('is-loaded');
  if (progressFill) progressFill.style.width = '0%';

  bootSplash.classList.add('is-phase-mac');
  bootSplash.hidden = false;

  // Stage 1 -> Stage 2: Happy Mac alone -> System 7.5 startup card
  bootExtTimers.push(
    window.setTimeout(() => {
      bootSplash.classList.remove('is-phase-mac');
    }, BOOT_HAPPY_MAC_MS),
  );

  // Extension icons march across bottom-left in sync with stepped progress bar
  extIcons.forEach((icon, i) => {
    const t = window.setTimeout(() => {
      icon.classList.add('is-loaded');
      if (progressFill) {
        progressFill.style.width = `${Math.round(((i + 1) / extIcons.length) * 100)}%`;
      }
    }, BOOT_HAPPY_MAC_MS + 90 + i * BOOT_EXT_STEP_MS);
    bootExtTimers.push(t);
  });

  bootTimer = window.setTimeout(finishBoot, BOOT_MS);
}

function handleHistoryLocation(): void {
  if (!booted) return;
  invalidatePendingOpens();
  const rawHash = window.location.hash;
  const parsedBrowser = parseBrowserHash(rawHash);
  if (parsedBrowser.isBrowser) {
    const existing = windows.find((w) => w.id === 'browser');
    if (existing && existing.browser) {
      setShaded(existing, false);
      // Activation syncs the hash, so restore the destination before it reads getUrl().
      existing.browser.navigate(parsedBrowser.url, 'restore');
      setActiveWindow('browser');
    } else {
      openWindow('browser', false, parsedBrowser.url, false);
    }
    return;
  }
  const hash = rawHash.replace(/^#/, '').toLowerCase();
  if (isPageId(hash)) {
    if (activeId !== hash) openWindow(hash, false);
  }
}

/** Register history and skip handlers before the first boot. */
export function installBoot(): void {
  bootSplash.addEventListener('click', finishBoot);

  window.addEventListener('popstate', handleHistoryLocation);
  window.addEventListener('hashchange', handleHistoryLocation);

  installInputSounds(() => !bootSplash.hidden);
}
