export const SOUND_STORAGE_KEY = 'macintosh-system-sound';
export const VOLUME_KEY = 'macintosh-sound-volume';
export const MOUSE_KEY = 'macintosh-mouse-level';
export const KEYBOARD_KEY = 'macintosh-keyboard-sound';
export const DEFAULT_ACTIVE_VOLUME = 4; // Step 4 of 7 on the System 7 speaker scale
export const DEFAULT_MOUSE_LEVEL = 2; // Medium

/** Read a bounded integer or use the default when storage is unavailable or malformed. */
export function storedLevel(key: string, fallback: number, max = 10): number {
  try {
    const raw = localStorage.getItem(key);
    const value = Number(raw);
    if (raw?.trim() && Number.isInteger(value) && value >= 0 && value <= max) return value;
  } catch { /* Storage may be disabled. Keep using in-memory settings. */ }
  return fallback;
}

/** Persist a preference when possible. The in-memory value remains authoritative. */
export function saveLevel(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(value));
  } catch { /* Storage may be disabled. Keep using in-memory settings. */ }
}

/** Honor the legacy mute switch only when no numeric volume has been saved. */
export function loadInitialVolume(): number {
  try {
    if (localStorage.getItem(VOLUME_KEY) != null) {
      return storedLevel(VOLUME_KEY, DEFAULT_ACTIVE_VOLUME);
    }
    if (localStorage.getItem(SOUND_STORAGE_KEY) === '0') return 0;
  } catch { /* Storage may be disabled. Keep using in-memory settings. */ }
  return DEFAULT_ACTIVE_VOLUME;
}
