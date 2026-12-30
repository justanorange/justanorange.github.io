import {
  BROWSER_BOOKMARKS,
  DEFAULT_PALETTE,
  DESKTOP_ITEMS,
  ICON_SVGS,
  MENU_ICONS,
  PAGES,
  PALETTE_PRESETS,
  type PageId,
} from '../data/pages';
import { createScreensaver } from './screensaver';
import { renderAtkinsonPortrait } from './dither';
import { buildCalculatorContent, type CalculatorController } from './calculator';
import { createRetroColorPicker, type RetroColorPickerController } from './color-picker';
import { installInputSounds, isSoundEnabled, onSoundChange, resetInputSounds } from './sound';
import { buildSoundPanel, syncSoundPanel } from './sound-panel';

type PaletteState = { id: string; desktop: string; surface: string; ink: string };
type Rect = { left: number; top: number; width: number; height: number };

type BrowserController = {
  navigate: (url: string, pushHistory?: boolean, fromPopstate?: boolean) => void;
  getUrl: () => string;
  destroy: () => void;
};

type WindowRecord = {
  id: PageId;
  el: HTMLElement;
  viewport: HTMLElement | null;
  syncScroll: () => void;
  resizeObserver: ResizeObserver | null;
  browser?: BrowserController;
  calculator?: CalculatorController;
  colorPicker?: RetroColorPickerController;
  x: number;
  y: number;
  w: number;
  h: number;
  shaded: boolean;
  zoomed: boolean;
  saved: { x: number; y: number; w: number; h: number } | null;
};

const STORAGE_KEY = 'macintosh-system-palette';
const MENUBAR_H = 28;
const BOOT_HAPPY_MAC_MS = 230;
const BOOT_EXT_STEP_MS = 135;
const BOOT_MS = 1520;
const VALID_IDS = new Set<string>([...DESKTOP_ITEMS.map((i) => i.id), 'calculator', 'sound']);
const NON_EMBEDDABLE_HOSTS = ['github.com', 'www.npmjs.com', 'npmjs.com', 'linkedin.com', 'www.linkedin.com'];

const stage = document.getElementById('desktop-stage')!;
const iconsLayer = document.getElementById('desktop-icons')!;
const windowsLayer = document.getElementById('windows-layer')!;
const bootSplash = document.getElementById('boot-splash')!;
const soundBtn = document.getElementById('menu-sound') as HTMLButtonElement | null;
const clockEl = document.getElementById('menu-clock')!;
const appMenuDropdown = document.getElementById('appmenu-dropdown')!;

const iconEls = new Map<PageId, HTMLButtonElement>();
for (const el of Array.from(iconsLayer.querySelectorAll<HTMLButtonElement>('.desktop-icon'))) {
  const id = el.dataset.iconId as PageId | undefined;
  if (id) iconEls.set(id, el);
}

const darkMedia = window.matchMedia('(prefers-color-scheme: dark)');
const MIDNIGHT_PALETTE = PALETTE_PRESETS.find((p) => p.id === 'midnight') ?? DEFAULT_PALETTE;

let followSystemTheme = false;
let palette: PaletteState = loadInitialPalette();
let lastLightPalette: PaletteState = isDarkHex(palette.surface) ? { ...DEFAULT_PALETTE } : { ...palette };

const screensaver = createScreensaver(() => {
  const preset = PALETTE_PRESETS.find((p) => p.id === palette.id);
  return {
    label: preset?.label ?? 'Custom',
    bg: palette.desktop,
    ink: palette.ink,
    isDark: isDarkHex(palette.surface),
  };
});
let openMenu: string | null = null;
let contextMenuEl: HTMLDivElement | null = null;
let activeAlertEl: HTMLDivElement | null = null;
let selectedIcon: PageId | null = null;
let windows: WindowRecord[] = [];
let activeId: PageId | null = null;
let zCounter = 10;
let bootTimer: number | null = null;
let bootExtTimers: number[] = [];
let booted = false;
let menuBlinking = false;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const prefersReducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function snapToDevicePixel(v: number): number {
  const dpr = window.devicePixelRatio || 1;
  return Math.round(v * dpr) / dpr;
}

function syncDevicePixelVars(): void {
  const dpr = window.devicePixelRatio || 1;
  const root = document.documentElement;
  const snapPos = (px: number) => `${Math.max(1, Math.round(px * dpr)) / dpr}px`;
  root.style.setProperty('--shadow-sm', snapPos(1));
  root.style.setProperty('--shadow', snapPos(2));
  root.style.setProperty('--shadow-lg', snapPos(3));
}

const fsDoc = document as Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};
const fsRoot = document.documentElement as HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

function canDesktopFullscreen(): boolean {
  return Boolean(
    fsDoc.fullscreenEnabled ||
      fsDoc.webkitFullscreenEnabled ||
      fsRoot.requestFullscreen ||
      fsRoot.webkitRequestFullscreen,
  );
}

function isDesktopFullscreen(): boolean {
  return Boolean(fsDoc.fullscreenElement || fsDoc.webkitFullscreenElement);
}

function toggleDesktopFullscreen(): void {
  if (!canDesktopFullscreen()) return;
  try {
    const res = isDesktopFullscreen()
      ? fsDoc.exitFullscreen
        ? fsDoc.exitFullscreen()
        : fsDoc.webkitExitFullscreen?.()
      : fsRoot.requestFullscreen
        ? fsRoot.requestFullscreen()
        : fsRoot.webkitRequestFullscreen?.();
    Promise.resolve(res).catch(() => {});
  } catch {}
}

function windowTitle(id: PageId): string {
  if (id === 'display') return 'Display';
  if (id === 'browser') return 'MacWeb 1.1';
  if (id === 'screensaver') return 'Screen Saver';
  if (id === 'photo') return 'photo.jpg';
  if (id === 'calculator') return 'Calculator';
  if (id === 'sound') return 'Sound';
  return PAGES[id].title;
}

// ---- Classic Mac OS ZoomRects animation -----------------------------------

function playZoomRects(from: Rect, to: Rect, onDone: () => void): void {
  if (prefersReducedMotion()) {
    onDone();
    return;
  }
  const steps = 4;
  const stepMs = 28;
  const nodes: HTMLDivElement[] = [];

  for (let i = 0; i < steps; i++) {
    window.setTimeout(() => {
      const t = (i + 1) / steps;
      const box = document.createElement('div');
      box.className = 's7-zoomrect';
      box.style.left = `${Math.round(from.left + (to.left - from.left) * t)}px`;
      box.style.top = `${Math.round(from.top + (to.top - from.top) * t)}px`;
      box.style.width = `${Math.round(from.width + (to.width - from.width) * t)}px`;
      box.style.height = `${Math.round(from.height + (to.height - from.height) * t)}px`;
      document.body.appendChild(box);
      nodes.push(box);
      if (nodes.length > 2) {
        nodes.shift()?.remove();
      }
    }, i * stepMs);
  }

  window.setTimeout(() => {
    for (const n of nodes) n.remove();
    onDone();
  }, steps * stepMs + 22);
}

function iconOriginRect(id: PageId): Rect {
  const el = iconEls.get(id);
  if (el) {
    const r = el.getBoundingClientRect();
    return { left: r.left + 20, top: r.top + 8, width: 48, height: 48 };
  }
  if (id === 'sound' && soundBtn) {
    const r = soundBtn.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  }
  if (id === 'calculator' || id === 'sound') {
    const appleBtn = document.querySelector<HTMLElement>('[data-menu="apple"] .menu-trigger');
    if (appleBtn) {
      const r = appleBtn.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    }
  }
  return { left: window.innerWidth / 2 - 24, top: window.innerHeight / 2 - 24, width: 48, height: 48 };
}

// ---- Smooth scroll helper -------------------------------------------------

const scrollAnimRaf = new WeakMap<HTMLElement, number>();

function smoothScrollBy(viewport: HTMLElement, deltaY: number, duration = 140): void {
  const prevRaf = scrollAnimRaf.get(viewport);
  if (prevRaf !== undefined) {
    cancelAnimationFrame(prevRaf);
    scrollAnimRaf.delete(viewport);
  }
  if (prefersReducedMotion() || duration <= 0) {
    viewport.scrollTop += deltaY;
    return;
  }
  const start = viewport.scrollTop;
  const target = clamp(start + deltaY, 0, Math.max(0, viewport.scrollHeight - viewport.clientHeight));
  const diff = target - start;
  if (Math.abs(diff) < 1) return;

  const t0 = performance.now();
  const tick = (now: number) => {
    const p = Math.min(1, (now - t0) / duration);
    const eased = 1 - Math.pow(1 - p, 2);
    viewport.scrollTop = start + diff * eased;
    if (p < 1) {
      scrollAnimRaf.set(viewport, requestAnimationFrame(tick));
    } else {
      scrollAnimRaf.delete(viewport);
    }
  };
  scrollAnimRaf.set(viewport, requestAnimationFrame(tick));
}

// ---- Palette --------------------------------------------------------------

function isHex(v: unknown): v is string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
}

function isDarkHex(hex: string): boolean {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}

function darkenHex(hex: string, amount = 0.08): string {
  const h = hex.replace('#', '');
  const r = Math.max(0, Math.round(parseInt(h.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(h.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(h.slice(4, 6), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function loadInitialPalette(): PaletteState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      followSystemTheme = false;
      return { ...DEFAULT_PALETTE };
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed.mode === 'auto') {
      followSystemTheme = true;
      return darkMedia.matches ? { ...MIDNIGHT_PALETTE } : { ...DEFAULT_PALETTE };
    }
    if (isHex(parsed.surface) && isHex(parsed.ink)) {
      followSystemTheme = false;
      const id = typeof parsed.id === 'string' ? parsed.id : 'custom';
      const preset = PALETTE_PRESETS.find((p) => p.id === id);
      if (
        preset &&
        preset.surface.toLowerCase() === parsed.surface.toLowerCase() &&
        preset.ink.toLowerCase() === parsed.ink.toLowerCase()
      ) {
        return { ...preset };
      }
      const desktop = isHex(parsed.desktop) ? parsed.desktop : darkenHex(parsed.surface);
      return { id: 'custom', desktop, surface: parsed.surface, ink: parsed.ink };
    }
  } catch {}
  followSystemTheme = false;
  return { ...DEFAULT_PALETTE };
}

function savePalette(p: PaletteState, autoMode = false): void {
  try {
    if (autoMode) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: 'auto' }));
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    }
  } catch {}
}

function ditherCanvasSize(cssSize: number, matchDevicePixels: boolean): number {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  if (matchDevicePixels || !Number.isInteger(dpr)) {
    return Math.max(64, Math.round(cssSize * dpr));
  }
  return Math.max(64, Math.round(cssSize));
}

function refreshPortraitCanvases(): void {
  const canvases = Array.from(windowsLayer.querySelectorAll<HTMLCanvasElement>('canvas[data-dither-src]'));
  for (const c of canvases) {
    const src = c.dataset.ditherSrc;
    if (!src) continue;
    const cssBase = Number(c.dataset.ditherCssSize);
    const size = cssBase
      ? ditherCanvasSize(cssBase, true)
      : ditherCanvasSize(Math.max(120, Math.round(c.clientWidth || 380)), false);
    renderAtkinsonPortrait(c, src, size, size, palette.surface, palette.ink).catch(() => {});
  }
}

let palettePersistTimer: number | null = null;

function applyPalette(p: PaletteState, autoMode = false, deferHeavy = false): void {
  followSystemTheme = autoMode;
  palette = { ...p };
  if (!isDarkHex(palette.surface)) lastLightPalette = { ...palette };
  const root = document.documentElement;
  root.style.setProperty('--desktop', palette.desktop);
  root.style.setProperty('--theme-surface', palette.surface);
  root.style.setProperty('--theme-ink', palette.ink);
  root.style.setProperty('--surface', palette.surface);
  root.style.setProperty('--ink', palette.ink);
  syncDisplayWindow();

  if (palettePersistTimer !== null) {
    window.clearTimeout(palettePersistTimer);
    palettePersistTimer = null;
  }
  if (deferHeavy) {
    palettePersistTimer = window.setTimeout(() => {
      palettePersistTimer = null;
      savePalette(palette, followSystemTheme);
      refreshPortraitCanvases();
    }, 120);
    return;
  }
  savePalette(palette, autoMode);
  refreshPortraitCanvases();
}

darkMedia.addEventListener?.('change', (e) => {
  if (!followSystemTheme) return;
  const next = e.matches ? MIDNIGHT_PALETTE : lastLightPalette;
  applyPalette(next, true);
});

function syncDisplayWindow(): void {
  const win = windows.find((w) => w.id === 'display');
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

// ---- Desktop icon layout --------------------------------------------------

function layoutIcons(): void {
  const vw = window.innerWidth;
  const vh = window.innerHeight - MENUBAR_H;
  const colW = 104;
  const rowH = 84;
  const padTop = 12;
  const padEdge = 14;

  if (vw >= 640 && vh >= rowH * 5 + padTop) {
    // Left group: system apps
    const systemIds: PageId[] = ['display', 'sound', 'browser', 'screensaver'];
    systemIds.forEach((id, i) => positionIcon(id, padEdge, padTop + i * rowH));

    // Right group: about me + projects (2 neat columns) + Trash bottom-right
    const farRightX = vw - padEdge - colW;
    const innerRightX = farRightX - colW - 8;
    const aboutIds: PageId[] = ['about', 'photo'];
    const projectIds: PageId[] = ['kranz', 'floven', 'raylay', 'rmp'];

    aboutIds.forEach((id, i) => positionIcon(id, innerRightX, padTop + i * rowH));
    projectIds.forEach((id, i) => positionIcon(id, farRightX, padTop + i * rowH));
    positionIcon('trash', farRightX, Math.max(padTop + 4 * rowH, vh - rowH - 8));
    return;
  }

  const cols = Math.max(2, Math.floor((vw - 16) / 104));
  const startX = Math.max(8, Math.floor((vw - cols * 104) / 2));
  DESKTOP_ITEMS.forEach((item, idx) => {
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    positionIcon(item.id, startX + c * 104, padTop + r * 86);
  });
}

function positionIcon(id: PageId, x: number, y: number): void {
  const el = iconEls.get(id);
  if (!el) return;
  el.style.left = `${snapToDevicePixel(x)}px`;
  el.style.top = `${snapToDevicePixel(y)}px`;
}

function selectIcon(id: PageId | null): void {
  selectedIcon = id;
  for (const [iconId, el] of iconEls) {
    el.classList.toggle('is-selected', iconId === id);
  }
}

// ---- Hash sync & #browser history -----------------------------------------

function browserHashForUrl(url: string): string {
  if (!url || url === HOME_URL) return '#browser';
  const bm = BROWSER_BOOKMARKS.find((b) => b.url === url);
  if (bm) return `#browser/${bm.id}`;
  return `#browser?url=${encodeURIComponent(url)}`;
}

function parseBrowserHash(rawHash: string): { isBrowser: boolean; url: string } {
  const clean = rawHash.replace(/^#/, '');
  if (clean.toLowerCase() === 'browser') return { isBrowser: true, url: HOME_URL };
  const slashMatch = clean.match(/^browser\/([^?#]+)$/i);
  if (slashMatch) {
    const slug = slashMatch[1].toLowerCase();
    const bm = BROWSER_BOOKMARKS.find((b) => b.id === slug);
    return { isBrowser: true, url: bm ? bm.url : HOME_URL };
  }
  const queryMatch = clean.match(/^browser\?url=(.+)$/i);
  if (queryMatch) {
    try {
      return { isBrowser: true, url: decodeURIComponent(queryMatch[1]) };
    } catch {
      return { isBrowser: true, url: HOME_URL };
    }
  }
  return { isBrowser: false, url: HOME_URL };
}

function syncHash(push = false): void {
  try {
    let target: string;
    if (activeId === 'browser') {
      const bw = windows.find((w) => w.id === 'browser');
      target = browserHashForUrl(bw?.browser?.getUrl() ?? HOME_URL);
    } else if (activeId) {
      target = `#${activeId}`;
    } else {
      target = window.location.pathname + window.location.search;
    }
    const current = window.location.hash || window.location.pathname + window.location.search;
    if (current !== target) {
      if (push) window.history.pushState(null, '', target);
      else window.history.replaceState(null, '', target);
    }
  } catch {}
}

// ---- Custom System 7 Scrollbar --------------------------------------------

const ARROW_UP_SVG = `<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><polygon points="6,2.2 10.2,8.5 1.8,8.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.2" stroke-linejoin="miter"/></svg>`;
const ARROW_DOWN_SVG = `<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><polygon points="1.8,3.5 10.2,3.5 6,9.8" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.2" stroke-linejoin="miter"/></svg>`;

function createScrollbar(viewport: HTMLElement): {
  scrollbarEl: HTMLElement;
  sync: () => void;
} {
  const scrollbarEl = document.createElement('div');
  scrollbarEl.className = 's7-scrollbar';

  const upBtn = document.createElement('button');
  upBtn.type = 'button';
  upBtn.className = 's7-scroll-arrow s7-scroll-arrow--up';
  upBtn.setAttribute('aria-label', 'Scroll up');
  upBtn.innerHTML = ARROW_UP_SVG;

  const track = document.createElement('div');
  track.className = 's7-scroll-track';

  const thumb = document.createElement('div');
  thumb.className = 's7-scroll-thumb';
  thumb.innerHTML = '<span></span><span></span><span></span>';
  track.appendChild(thumb);

  const downBtn = document.createElement('button');
  downBtn.type = 'button';
  downBtn.className = 's7-scroll-arrow s7-scroll-arrow--down';
  downBtn.setAttribute('aria-label', 'Scroll down');
  downBtn.innerHTML = ARROW_DOWN_SVG;

  scrollbarEl.append(upBtn, track, downBtn);

  const sync = () => {
    const scrollH = viewport.scrollHeight;
    const viewH = viewport.clientHeight;
    const maxScroll = scrollH - viewH;
    if (maxScroll <= 1) {
      scrollbarEl.classList.add('is-disabled');
      return;
    }
    scrollbarEl.classList.remove('is-disabled');
    const trackH = track.clientHeight;
    if (trackH <= 0) return;
    const thumbH = clamp(Math.round((viewH / scrollH) * trackH), 24, trackH);
    const maxTravel = Math.max(0, trackH - thumbH);
    const frac = clamp(viewport.scrollTop / maxScroll, 0, 1);
    thumb.style.height = `${thumbH}px`;
    thumb.style.top = `${Math.round(maxTravel * frac)}px`;
  };

  viewport.addEventListener('scroll', sync, { passive: true });

  const wireArrow = (btn: HTMLButtonElement, dir: -1 | 1) => {
    btn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      btn.classList.add('is-pressed');
      btn.setPointerCapture(e.pointerId);
      smoothScrollBy(viewport, dir * 36, 100);

      let repeatRaf = 0;
      const holdTimer = window.setTimeout(() => {
        const step = () => {
          viewport.scrollTop += dir * 6;
          repeatRaf = requestAnimationFrame(step);
        };
        repeatRaf = requestAnimationFrame(step);
      }, 240);

      const stop = () => {
        window.clearTimeout(holdTimer);
        if (repeatRaf) cancelAnimationFrame(repeatRaf);
        btn.classList.remove('is-pressed');
        btn.removeEventListener('pointerup', stop);
        btn.removeEventListener('pointercancel', stop);
      };
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointercancel', stop);
    });
  };
  wireArrow(upBtn, -1);
  wireArrow(downBtn, 1);

  track.addEventListener('pointerdown', (e) => {
    if (e.target === thumb || thumb.contains(e.target as Node)) return;
    e.stopPropagation();
    const thumbRect = thumb.getBoundingClientRect();
    const page = Math.max(40, viewport.clientHeight - 28);
    if (e.clientY < thumbRect.top) smoothScrollBy(viewport, -page, 140);
    else if (e.clientY > thumbRect.bottom) smoothScrollBy(viewport, page, 140);
  });

  thumb.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    thumb.classList.add('is-dragging');
    thumb.setPointerCapture(e.pointerId);
    const startY = e.clientY;
    const startScroll = viewport.scrollTop;
    const trackH = track.clientHeight;
    const thumbH = thumb.offsetHeight;
    const maxTravel = Math.max(1, trackH - thumbH);
    const maxScroll = Math.max(0, viewport.scrollHeight - viewport.clientHeight);

    const onMove = (ev: PointerEvent) => {
      const dy = ev.clientY - startY;
      viewport.scrollTop = clamp(startScroll + (dy / maxTravel) * maxScroll, 0, maxScroll);
    };
    const onUp = () => {
      thumb.classList.remove('is-dragging');
      thumb.removeEventListener('pointermove', onMove);
      thumb.removeEventListener('pointerup', onUp);
      thumb.removeEventListener('pointercancel', onUp);
    };
    thumb.addEventListener('pointermove', onMove);
    thumb.addEventListener('pointerup', onUp);
    thumb.addEventListener('pointercancel', onUp);
  });

  return { scrollbarEl, sync };
}

// ---- MacWeb Browser UI ----------------------------------------------------

function isUrlEmbeddable(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    return !NON_EMBEDDABLE_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
  } catch {
    return false;
  }
}

function findReaderPageForUrl(url: string): {
  title: string;
  logoSvg: string;
  tagline: string;
  installCmd?: string;
  highlights: string[];
  liveDocsUrl?: string;
} | null {
  const lower = url.toLowerCase();
  const matched = BROWSER_BOOKMARKS.find(
    (b) =>
      b.url.toLowerCase() === lower ||
      (b.pageId && PAGES[b.pageId].links?.some((l) => l.href.toLowerCase() === lower)),
  );
  if (matched?.pageId) {
    const p = PAGES[matched.pageId];
    return {
      title: p.heading,
      logoSvg: ICON_SVGS[matched.pageId],
      tagline: matched.tagline ?? p.lead,
      installCmd: matched.installCmd,
      highlights: p.sections?.flatMap((s) => s.items ?? []) ?? [],
      liveDocsUrl: p.links?.find((l) => l.embeddable)?.href,
    };
  }
  return null;
}

function parseGithubRepo(url: string): { owner: string; repo: string } | null {
  try {
    const u = new URL(url);
    if (u.hostname.toLowerCase() !== 'github.com') return null;
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length === 2) return { owner: parts[0], repo: parts[1] };
  } catch {}
  return null;
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<picture[\s\S]*?<\/picture>/gi, '')
    .replace(/<img\b[^>]*>/gi, '')
    .replace(/<source\b[^>]*>/gi, '')
    .replace(/<\/?(?:a|p|div|span|strong|em|h[1-6]|br)\b[^>]*>/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function renderInlineMarkdown(raw: string, repoBase?: string): string {
  const cleaned = raw
    .replace(/<picture[\s\S]*?<\/picture>/gi, '')
    .replace(/<img\b[^>]*>/gi, '')
    .replace(/<source\b[^>]*>/gi, '')
    .trim();
  let s = escapeHtml(cleaned);
  // Inline code
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  // Bold
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Links [text](href) — allowlist only http(s) and fragment anchors
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, href: string) => {
    const trimmedHref = href.trim();
    let resolved = trimmedHref;
    if (repoBase && !/^[a-z][a-z0-9+.-]*:/i.test(trimmedHref) && !trimmedHref.startsWith('#')) {
      resolved = `${repoBase}/blob/main/${trimmedHref.replace(/^\.\//, '')}`;
    }
    if (!/^(?:https?:\/\/|#)/i.test(resolved)) {
      return label;
    }
    return `<a class="s7-link" href="${escapeHtml(resolved)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });
  return s;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((c) => c.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(trimmed);
}

function renderMarkdown(md: string, repoBase?: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inCode = false;
  let codeLines: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trimStart().startsWith('```')) {
      closeList();
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        out.push(`<pre class="s7-md-pre"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        inCode = false;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      closeList();
      continue;
    }

    // GFM pipe tables
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      closeList();
      const headers = splitTableRow(trimmed);
      i += 1; // skip separator row
      const rows: string[][] = [];
      while (i + 1 < lines.length && lines[i + 1].trim().includes('|') && lines[i + 1].trim() !== '') {
        i += 1;
        rows.push(splitTableRow(lines[i]));
      }
      const headHtml = headers.map((h) => `<th>${renderInlineMarkdown(h, repoBase)}</th>`).join('');
      const bodyHtml = rows
        .map((r) => `<tr>${r.map((c) => `<td>${renderInlineMarkdown(c, repoBase)}</td>`).join('')}</tr>`)
        .join('');
      out.push(
        `<div class="s7-md-table-wrap"><table class="s7-md-table"><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`,
      );
      continue;
    }

    // Skip raw HTML blocks (badges, logos, centered HTML headings)
    if (/^<\/?(p|img|picture|source|a|div|h[1-6]|strong)\b/i.test(trimmed)) {
      closeList();
      if (/^<h1\b/i.test(trimmed)) {
        const text = stripHtmlTags(trimmed);
        if (text) out.push(`<h1 class="s7-md-h1">${escapeHtml(text)}</h1>`);
      }
      continue;
    }

    const heading = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      closeList();
      const level = Math.min(4, heading[1].length);
      const rendered = renderInlineMarkdown(heading[2], repoBase);
      if (rendered) {
        out.push(`<h${level} class="s7-md-h${level}">${rendered}</h${level}>`);
      }
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      if (!inList) {
        out.push('<ul class="s7-md-list">');
        inList = true;
      }
      out.push(`<li>${renderInlineMarkdown(trimmed.replace(/^[-*]\s+/, ''), repoBase)}</li>`);
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      closeList();
      out.push('<hr class="s7-md-hr" />');
      continue;
    }

    closeList();
    const pHtml = renderInlineMarkdown(trimmed, repoBase);
    if (pHtml) out.push(`<p class="s7-md-p">${pHtml}</p>`);
  }

  closeList();
  if (inCode) {
    out.push(`<pre class="s7-md-pre"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }
  return out.join('\n');
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const HOME_URL = 'about:home';

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === HOME_URL) return HOME_URL;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

const NAV_BACK_SVG = `<svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" aria-hidden="true"><polygon points="8.5,2 3.5,6 8.5,10"/></svg>`;
const NAV_FWD_SVG = `<svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" aria-hidden="true"><polygon points="3.5,2 8.5,6 3.5,10"/></svg>`;
const NAV_HOME_SVG = `<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="miter" aria-hidden="true"><path d="M1.5 6.2 L6 2 L10.5 6.2"/><path d="M3 5.4 V10 H9 V5.4"/></svg>`;
const NAV_RELOAD_SVG = `<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" aria-hidden="true"><path d="M9.4 6A3.4 3.4 0 1 1 8.3 3.5"/><polygon points="9.8,1.5 9.8,4.6 6.7,4.6" fill="currentColor" stroke="none"/></svg>`;
const EXT_ARROW_SVG = `<svg viewBox="0 0 10 10" width="9" height="9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square" aria-hidden="true"><path d="M2.5 7.5 L7.5 2.5 M4 2.5 H7.5 V6"/></svg>`;
const CHECK_SVG = `<svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">
  <path d="M0 4h2v1h1v1h1V4h1V3h1V2h1V1h1V0h2v1H9v1H8v1H7v2H6v2H5v2H3V8H2V7H1V6H0z"/>
</svg>`;

function buildBrowserContent(initialUrl?: string): { root: HTMLElement; controller: BrowserController } {
  const root = document.createElement('div');
  root.className = 's7-browser';

  const toolbar = document.createElement('div');
  toolbar.className = 's7-browser-toolbar';

  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 's7-browser-nav-btn';
  backBtn.innerHTML = NAV_BACK_SVG;
  backBtn.title = 'Back';
  backBtn.setAttribute('aria-label', 'Back');

  const fwdBtn = document.createElement('button');
  fwdBtn.type = 'button';
  fwdBtn.className = 's7-browser-nav-btn';
  fwdBtn.innerHTML = NAV_FWD_SVG;
  fwdBtn.title = 'Forward';
  fwdBtn.setAttribute('aria-label', 'Forward');

  const reloadBtn = document.createElement('button');
  reloadBtn.type = 'button';
  reloadBtn.className = 's7-browser-nav-btn';
  reloadBtn.innerHTML = NAV_RELOAD_SVG;
  reloadBtn.title = 'Reload';
  reloadBtn.setAttribute('aria-label', 'Reload');

  const homeBtn = document.createElement('button');
  homeBtn.type = 'button';
  homeBtn.className = 's7-browser-nav-btn';
  homeBtn.innerHTML = NAV_HOME_SVG;
  homeBtn.title = 'Home';
  homeBtn.setAttribute('aria-label', 'Home');

  const urlForm = document.createElement('form');
  urlForm.className = 's7-browser-form';
  const urlLabel = document.createElement('span');
  urlLabel.className = 's7-browser-loc-label';
  urlLabel.textContent = 'Location:';
  const urlInput = document.createElement('input');
  urlInput.type = 'text';
  urlInput.className = 's7-browser-url';
  urlInput.setAttribute('aria-label', 'Location URL');
  urlForm.append(urlLabel, urlInput);

  const openExtBtn = document.createElement('a');
  openExtBtn.className = 's7-browser-ext';
  openExtBtn.target = '_blank';
  openExtBtn.rel = 'noopener noreferrer';
  openExtBtn.title = 'Open in new tab';
  openExtBtn.setAttribute('aria-label', 'Open in new tab');
  openExtBtn.innerHTML = `<span>Open</span>${EXT_ARROW_SVG}`;

  toolbar.append(backBtn, fwdBtn, reloadBtn, homeBtn, urlForm, openExtBtn);

  const bookmarksBar = document.createElement('div');
  bookmarksBar.className = 's7-browser-bookmarks';
  const bmBtns: Array<{ url: string; btn: HTMLButtonElement }> = [];
  for (const bm of BROWSER_BOOKMARKS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 's7-browser-bm';
    btn.textContent = bm.label;
    btn.addEventListener('click', () => navigate(bm.url, true));
    bookmarksBar.appendChild(btn);
    bmBtns.push({ url: bm.url, btn });
  }

  const stageWrap = document.createElement('div');
  stageWrap.className = 's7-browser-stage';

  const iframe = document.createElement('iframe');
  iframe.className = 's7-browser-frame';
  iframe.title = 'MacWeb live preview';
  iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
  iframe.setAttribute('referrerpolicy', 'no-referrer');

  const loadingOverlay = document.createElement('div');
  loadingOverlay.className = 's7-browser-loading';
  loadingOverlay.hidden = true;
  loadingOverlay.innerHTML = `
    <div class="s7-browser-loading-card">
      <div class="s7-browser-loading-text">Connecting...</div>
      <div class="s7-progress-bar"><div class="s7-progress-fill"></div></div>
    </div>
  `;
  const loadingTextEl = loadingOverlay.querySelector<HTMLElement>('.s7-browser-loading-text')!;

  const fallback = document.createElement('div');
  fallback.className = 's7-browser-fallback';
  fallback.hidden = true;

  stageWrap.append(iframe, loadingOverlay, fallback);

  const statusBar = document.createElement('div');
  statusBar.className = 's7-browser-status';
  statusBar.textContent = 'Document: Ready';

  root.append(toolbar, bookmarksBar, stageWrap, statusBar);

  const historyStack: string[] = [];
  let historyIdx = -1;
  let currentUrl = HOME_URL;
  let navSeq = 0;
  let loadTimer: number | null = null;
  let readmeAbort: AbortController | null = null;
  let mounted = false;

  const clearLoadTimer = () => {
    if (loadTimer !== null) {
      window.clearTimeout(loadTimer);
      loadTimer = null;
    }
  };

  const abortReadmeFetch = () => {
    if (readmeAbort) {
      readmeAbort.abort();
      readmeAbort = null;
    }
  };

  const updateNavButtons = () => {
    backBtn.disabled = historyIdx <= 0;
    fwdBtn.disabled = historyIdx < 0 || historyIdx >= historyStack.length - 1;
  };

  iframe.addEventListener('load', () => {
    clearLoadTimer();
    if (!iframe.hidden) {
      loadingOverlay.hidden = true;
      statusBar.textContent = 'Document: Done';
    }
  });

  const navigate = (rawUrl: string, pushHistory = true, fromPopstate = false) => {
    const url = normalizeUrl(rawUrl);
    const changed = url !== currentUrl;
    currentUrl = url;
    clearLoadTimer();
    abortReadmeFetch();
    if (pushHistory) {
      if (historyStack[historyIdx] !== url) {
        historyStack.splice(historyIdx + 1);
        historyStack.push(url);
        historyIdx = historyStack.length - 1;
      }
    } else if (fromPopstate) {
      const existingIdx = historyStack.lastIndexOf(url);
      if (existingIdx !== -1) {
        historyIdx = existingIdx;
      } else {
        historyStack.push(url);
        historyIdx = historyStack.length - 1;
      }
    }
    if (!fromPopstate && mounted) {
      try {
        const targetHash = browserHashForUrl(url);
        if (window.location.hash !== targetHash) {
          if (pushHistory && changed) window.history.pushState({ macweb: true, url }, '', targetHash);
          else window.history.replaceState({ macweb: true, url }, '', targetHash);
        }
      } catch {}
    }
    urlInput.value = url;
    openExtBtn.hidden = url === HOME_URL;
    openExtBtn.href = url === HOME_URL ? '#' : url;
    for (const item of bmBtns) {
      item.btn.classList.toggle('is-active', item.url === url);
    }
    updateNavButtons();

    if (url === HOME_URL) {
      loadingOverlay.hidden = true;
      iframe.hidden = true;
      iframe.src = 'about:blank';
      fallback.hidden = false;
      ++navSeq;
      renderHomePage();
      return;
    }

    if (isUrlEmbeddable(url)) {
      fallback.hidden = true;
      iframe.hidden = false;
      let hostLabel = url;
      try {
        hostLabel = new URL(url).hostname;
      } catch {}
      loadingTextEl.textContent = `Connecting to ${hostLabel}...`;
      loadingOverlay.hidden = false;
      statusBar.textContent = `Loading ${url}...`;
      const mySeq = ++navSeq;
      // Force reload even if same URL or slow transition so loading state is immediate
      iframe.src = url;
      loadTimer = window.setTimeout(() => {
        if (mySeq === navSeq && !iframe.hidden) {
          loadingOverlay.hidden = true;
          statusBar.textContent = 'Document: Done';
        }
      }, 6000);
    } else {
      loadingOverlay.hidden = true;
      iframe.hidden = true;
      iframe.src = 'about:blank';
      fallback.hidden = false;
      const mySeq = ++navSeq;
      const ghRepo = parseGithubRepo(url);

      if (ghRepo) {
        const repoBase = `https://github.com/${ghRepo.owner}/${ghRepo.repo}`;
        const rawUrl = `https://raw.githubusercontent.com/${ghRepo.owner}/${ghRepo.repo}/HEAD/README.md`;
        statusBar.textContent = `Loading README from ${ghRepo.owner}/${ghRepo.repo}...`;
        fallback.innerHTML = `
          <div class="s7-readme-shell">
            <div class="s7-readme-bar">
              <span class="s7-readme-repo">${escapeHtml(ghRepo.owner)}/${escapeHtml(ghRepo.repo)} / README.md</span>
              <a class="s7-browser-ext" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"><span>Open on GitHub</span>${EXT_ARROW_SVG}</a>
            </div>
            <div class="s7-readme-body"><p class="s7-md-p">Loading README.md from GitHub...</p></div>
          </div>
        `;
        const controller = new AbortController();
        readmeAbort = controller;
        fetch(rawUrl, { signal: controller.signal })
          .then((res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.text();
          })
          .then((md) => {
            if (mySeq !== navSeq || controller.signal.aborted) return;
            const bodyEl = fallback.querySelector('.s7-readme-body');
            if (bodyEl) bodyEl.innerHTML = renderMarkdown(md, repoBase);
            statusBar.textContent = `GitHub README: ${ghRepo.owner}/${ghRepo.repo}`;
          })
          .catch((err) => {
            if (controller.signal.aborted || mySeq !== navSeq) return;
            if (err instanceof DOMException && err.name === 'AbortError') return;
            renderFallbackReader(url);
          });
        return;
      }

      renderFallbackReader(url);
    }
  };

  const renderHomePage = () => {
    const rowsHtml = BROWSER_BOOKMARKS.map((bm) => {
      const logo = bm.pageId ? ICON_SVGS[bm.pageId] : '';
      const host = bm.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
      return `
        <button type="button" class="s7-home-item" data-home-url="${escapeHtml(bm.url)}">
          <span class="s7-home-logo">${logo}</span>
          <span class="s7-home-meta">
            <span class="s7-home-name">${escapeHtml(bm.label)}</span>
            <span class="s7-home-desc">${escapeHtml(bm.tagline ?? '')}</span>
            <span class="s7-home-url">${escapeHtml(host)}</span>
          </span>
        </button>
      `;
    }).join('');

    fallback.innerHTML = `
      <div class="s7-home-page">
        <div class="s7-home-head">
          <span class="s7-home-globe">${ICON_SVGS.browser}</span>
          <div>
            <div class="s7-home-title">Vladimir Lobas</div>
            <div class="s7-home-sub">Home Page</div>
          </div>
        </div>
        <hr class="s7-home-hr" />
        <div class="s7-home-section">Projects</div>
        <div class="s7-home-grid">${rowsHtml}</div>
        <hr class="s7-home-hr" />
        <div class="s7-home-section">Profiles</div>
        <div class="s7-home-links">
          <a class="s7-btn s7-btn-ext" href="https://github.com/justanorange" target="_blank" rel="noopener noreferrer"><span>GitHub</span>${EXT_ARROW_SVG}</a>
          <a class="s7-btn s7-btn-ext" href="https://www.linkedin.com/in/vladimir-lobas/" target="_blank" rel="noopener noreferrer"><span>LinkedIn</span>${EXT_ARROW_SVG}</a>
        </div>
      </div>
    `;
    for (const btn of Array.from(fallback.querySelectorAll<HTMLButtonElement>('[data-home-url]'))) {
      btn.addEventListener('click', () => {
        const target = btn.dataset.homeUrl;
        if (target) navigate(target, true);
      });
    }
    statusBar.textContent = 'Document: Home';
  };

  const renderFallbackReader = (url: string) => {
    const reader = findReaderPageForUrl(url);
    if (reader) {
      const itemsHtml = reader.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('');
      const installHtml = reader.installCmd
        ? `<div class="s7-reader-cmd"><code>${escapeHtml(reader.installCmd)}</code><button type="button" class="s7-reader-copy" data-copy="${escapeHtml(reader.installCmd)}">Copy</button></div>`
        : '';
      const liveBtnHtml = reader.liveDocsUrl
        ? `<button type="button" class="s7-btn s7-btn-default" data-live-url="${escapeHtml(reader.liveDocsUrl)}">Open Live Docs</button>`
        : '';

      fallback.innerHTML = `
        <div class="s7-reader-page">
          <div class="s7-reader-head">
            <span class="s7-reader-logo">${reader.logoSvg}</span>
            <div>
              <div class="s7-reader-title">${escapeHtml(reader.title)}</div>
              <div class="s7-reader-url">${escapeHtml(url)}</div>
            </div>
          </div>
          <p class="s7-reader-lead">${escapeHtml(reader.tagline)}</p>
          ${installHtml}
          <ul class="s7-reader-list">${itemsHtml}</ul>
          <div class="s7-reader-actions">
            ${liveBtnHtml}
            <a class="s7-btn s7-btn-ext ${liveBtnHtml ? '' : 's7-btn-default'}" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"><span>Open Original</span>${EXT_ARROW_SVG}</a>
          </div>
        </div>
      `;
      for (const btn of Array.from(fallback.querySelectorAll<HTMLButtonElement>('[data-live-url]'))) {
        btn.addEventListener('click', () => {
          const target = btn.dataset.liveUrl;
          if (target) navigate(target, true);
        });
      }
      const copyBtn = fallback.querySelector<HTMLButtonElement>('[data-copy]');
      copyBtn?.addEventListener('click', () => {
        const text = copyBtn.dataset.copy ?? '';
        navigator.clipboard?.writeText(text).catch(() => {});
        copyBtn.textContent = 'Copied';
        window.setTimeout(() => {
          copyBtn.textContent = 'Copy';
        }, 1200);
      });
      statusBar.textContent = `MacWeb Reader: ${reader.title}`;
    } else {
      fallback.innerHTML = `
        <div class="s7-browser-fallback-card">
          <div class="s7-browser-fallback-title">External Site</div>
          <p>This site blocks embedded preview (X-Frame-Options). Open it directly in a new tab.</p>
          <p class="s7-browser-fallback-url">${escapeHtml(url)}</p>
          <a class="s7-btn s7-btn-ext s7-btn-default" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"><span>Open in New Tab</span>${EXT_ARROW_SVG}</a>
        </div>
      `;
      statusBar.textContent = 'External site (open in a new tab)';
    }
  };

  backBtn.addEventListener('click', () => {
    if (historyIdx > 0) {
      historyIdx -= 1;
      navigate(historyStack[historyIdx], false);
    }
  });
  fwdBtn.addEventListener('click', () => {
    if (historyIdx < historyStack.length - 1) {
      historyIdx += 1;
      navigate(historyStack[historyIdx], false);
    }
  });
  reloadBtn.addEventListener('click', () => {
    if (historyIdx >= 0) navigate(historyStack[historyIdx], false);
  });
  homeBtn.addEventListener('click', () => {
    navigate(HOME_URL, true);
  });
  urlForm.addEventListener('submit', (e) => {
    e.preventDefault();
    navigate(urlInput.value, true);
  });

  navigate(initialUrl || HOME_URL, true, false);
  mounted = true;

  const destroy = () => {
    clearLoadTimer();
    abortReadmeFetch();
    ++navSeq;
  };

  return { root, controller: { navigate, getUrl: () => currentUrl, destroy } };
}

function openBrowserAt(url: string): void {
  const existing = windows.find((w) => w.id === 'browser');
  if (existing && existing.browser) {
    existing.shaded = false;
    existing.el.classList.remove('is-shaded');
    setActiveWindow('browser');
    existing.browser.navigate(url, true);
    return;
  }
  openWindow('browser', true, url);
}

// ---- Windows --------------------------------------------------------------

function triggerButtonWithPress(btn: HTMLButtonElement, action: () => void): void {
  if (prefersReducedMotion()) {
    action();
    return;
  }
  btn.classList.add('is-pressed');
  window.setTimeout(() => {
    btn.classList.remove('is-pressed');
    action();
  }, 100);
}

function buildPhotoViewerContent(): { root: HTMLElement; resizeObserver: ResizeObserver | null } {
  const root = document.createElement('div');
  root.className = 's7-photo-viewer';

  const bar = document.createElement('div');
  bar.className = 's7-photo-bar';
  const modeGroup = document.createElement('div');
  modeGroup.className = 's7-photo-modes';
  const ditherBtn = document.createElement('button');
  ditherBtn.type = 'button';
  ditherBtn.className = 's7-photo-mode is-active';
  ditherBtn.textContent = 'Mono';
  const origBtn = document.createElement('button');
  origBtn.type = 'button';
  origBtn.className = 's7-photo-mode';
  origBtn.textContent = 'Color';
  modeGroup.append(ditherBtn, origBtn);

  const info = document.createElement('span');
  info.className = 's7-photo-info';
  info.textContent = '720 x 720, JPEG';
  bar.append(modeGroup, info);

  const stageWrap = document.createElement('div');
  stageWrap.className = 's7-photo-stage';

  const canvas = document.createElement('canvas');
  canvas.className = 's7-photo-canvas';
  canvas.dataset.ditherSrc = './img/photo.jpg';

  const img = document.createElement('img');
  img.className = 's7-photo-img';
  img.src = './img/photo.jpg';
  img.alt = 'Vladimir Lobas';
  img.hidden = true;

  stageWrap.append(canvas, img);
  root.append(bar, stageWrap);

  let lastRenderedSize = 0;
  const renderExact = () => {
    if (canvas.hidden) return;
    const cssSide = Math.max(120, Math.round(Math.min(stageWrap.clientWidth - 28, stageWrap.clientHeight - 28)));
    const side = ditherCanvasSize(cssSide, false);
    if (side <= 0 || side === lastRenderedSize) return;
    lastRenderedSize = side;
    renderAtkinsonPortrait(canvas, './img/photo.jpg', side, side, palette.surface, palette.ink).catch(() => {});
  };

  let ro: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => renderExact());
    ro.observe(stageWrap);
  }
  requestAnimationFrame(renderExact);

  const setMode = (mode: 'dither' | 'original') => {
    const isDither = mode === 'dither';
    ditherBtn.classList.toggle('is-active', isDither);
    origBtn.classList.toggle('is-active', !isDither);
    canvas.hidden = !isDither;
    img.hidden = isDither;
    if (isDither) renderExact();
  };
  ditherBtn.addEventListener('click', () => setMode('dither'));
  origBtn.addEventListener('click', () => setMode('original'));

  return { root, resizeObserver: ro };
}

const TRASH_FILES: Array<{ name: string; badge: string }> = [
  { name: 'portfolio-v1-final-FINAL.html', badge: 'HTML' },
  { name: 'untitled-startup.fig', badge: 'FIG' },
  { name: 'todo-app-rewrite.zip', badge: 'ZIP' },
  { name: 'jquery-1.4.2.min.js', badge: 'JS' },
];

function trashDocSvg(badge: string): string {
  return `<svg viewBox="0 0 40 40" width="40" height="40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M8 4 H25 L32 11 V35 H8 Z" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="miter"/>
    <line x1="9.5" y1="36.5" x2="33.5" y2="36.5" stroke="var(--ink)" stroke-width="1.4"/>
    <line x1="33.5" y1="12" x2="33.5" y2="37.2" stroke="var(--ink)" stroke-width="1.4"/>
    <path d="M25 4 V11 H32" fill="var(--desktop)" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="miter"/>
    <line x1="12" y1="16" x2="27" y2="16" stroke="var(--ink)" stroke-width="1.2"/>
    <line x1="12" y1="20" x2="24" y2="20" stroke="var(--ink)" stroke-width="1.2"/>
    <rect x="11" y="24" width="18" height="8" fill="var(--ink)"/>
    <text x="20" y="30.2" text-anchor="middle" fill="var(--surface)" font-size="6.2" font-family="ChicagoFLF, monospace">${badge}</text>
  </svg>`;
}

// ---- Classic System 7 Modal Alert Dialog ----------------------------------

const ALERT_STOP_SVG = `<svg viewBox="0 0 36 36" width="36" height="36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <polygon points="11,2 25,2 34,11 34,25 25,34 11,34 2,25 2,11" fill="var(--ink)"/>
  <polygon points="12.2,4.5 23.8,4.5 31.5,12.2 31.5,23.8 23.8,31.5 12.2,31.5 4.5,23.8 4.5,12.2" fill="var(--surface)" stroke="var(--ink)" stroke-width="1"/>
  <rect x="16.2" y="9" width="3.6" height="12" fill="var(--ink)"/>
  <rect x="16.2" y="23.5" width="3.6" height="3.6" fill="var(--ink)"/>
</svg>`;

function closeSystemAlert(): void {
  if (activeAlertEl) {
    activeAlertEl.remove();
    activeAlertEl = null;
  }
}

function showSystemAlert(message: string): void {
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
  activeAlertEl = backdrop;
  okBtn.focus();
}

function buildTrashBody(): HTMLElement {
  const body = document.createElement('div');
  body.className = 's7-window-body s7-trash-body';

  const grid = document.createElement('div');
  grid.className = 's7-trash-grid';
  const itemBtns: HTMLButtonElement[] = [];

  for (const file of TRASH_FILES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 's7-trash-icon';
    btn.innerHTML = `<span class="s7-trash-icon-art">${trashDocSvg(file.badge)}</span><span class="s7-trash-icon-label">${escapeHtml(file.name)}</span>`;
    btn.addEventListener('click', () => {
      for (const b of itemBtns) b.classList.toggle('is-selected', b === btn);
      showSystemAlert(`The document "${file.name}" could not be opened, because it is in the Trash.`);
    });
    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      for (const b of itemBtns) b.classList.toggle('is-selected', b === btn);
      showContextMenu(e.clientX, e.clientY, [
        {
          kind: 'item',
          label: 'Open',
          onSelect: () =>
            showSystemAlert(`The document "${file.name}" could not be opened, because it is in the Trash.`),
        },
        {
          kind: 'item',
          label: 'Put Away',
          onSelect: () =>
            showSystemAlert(`"${file.name}" could not be put away. Honestly, it is better off in the Trash.`),
        },
        { kind: 'sep' },
        {
          kind: 'item',
          label: 'Empty Trash...',
          onSelect: () =>
            showSystemAlert(
              'The Trash could not be emptied. Some of these side projects might still be useful someday.',
            ),
        },
      ]);
    });
    itemBtns.push(btn);
    grid.appendChild(btn);
  }
  body.appendChild(grid);

  body.addEventListener('contextmenu', (e) => {
    if ((e.target as HTMLElement | null)?.closest('.s7-trash-icon')) return;
    e.preventDefault();
    e.stopPropagation();
    for (const b of itemBtns) b.classList.remove('is-selected');
    showContextMenu(e.clientX, e.clientY, [
      {
        kind: 'item',
        label: 'Empty Trash...',
        onSelect: () =>
          showSystemAlert(
            'The Trash could not be emptied. Some of these side projects might still be useful someday.',
          ),
      },
      { kind: 'sep' },
      { kind: 'item', label: 'Close Window', onSelect: () => closeWindow('trash', true) },
    ]);
  });

  return body;
}

function buildPageBody(
  id: keyof typeof PAGES | 'display',
  onColorPicker?: (ctrl: RetroColorPickerController) => void,
): HTMLElement {
  if (id === 'trash') return buildTrashBody();
  const body = document.createElement('div');
  body.className = 's7-window-body';

  if (id === 'display') {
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
    body.querySelector<HTMLButtonElement>('[data-mode="light"]')?.addEventListener('click', () => {
      const light = isDarkHex(lastLightPalette.surface) ? DEFAULT_PALETTE : lastLightPalette;
      applyPalette(light, false);
    });
    body.querySelector<HTMLButtonElement>('[data-mode="dark"]')?.addEventListener('click', () => {
      if (!isDarkHex(palette.surface)) lastLightPalette = { ...palette };
      applyPalette(MIDNIGHT_PALETTE, darkMedia.matches);
    });
    const presetsEl = body.querySelector('.display-presets')!;
    for (const preset of PALETTE_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'display-preset';
      btn.dataset.presetId = preset.id;
      btn.innerHTML = `<span class="display-swatch" style="background:${preset.surface}"><span class="display-swatch-ink" style="background:${preset.ink}"></span></span><span class="display-preset-name">${preset.label}</span>`;
      btn.addEventListener('click', () => {
        const useAuto = preset.id === 'midnight' && darkMedia.matches;
        applyPalette(preset, useAuto);
      });
      presetsEl.appendChild(btn);
    }
    const picker = createRetroColorPicker({
      onChange: (role, hex) => {
        const nextSurface = role === 'surface' ? hex : palette.surface;
        const nextInk = role === 'ink' ? hex : palette.ink;
        applyPalette(
          {
            id: 'custom',
            desktop: darkenHex(nextSurface, 0.08),
            surface: nextSurface,
            ink: nextInk,
          },
          false,
          true,
        );
      },
      onToggle: (isOpen) => {
        requestAnimationFrame(() => {
          const win = windows.find((w) => w.id === 'display');
          if (!win) return;
          win.syncScroll();
          if (isOpen && win.viewport) {
            const maxScroll = Math.max(0, win.viewport.scrollHeight - win.viewport.clientHeight);
            const triggersTop =
              picker.root.getBoundingClientRect().top - win.viewport.getBoundingClientRect().top + win.viewport.scrollTop;
            const targetTop = Math.min(Math.max(0, triggersTop - 12), maxScroll);
            const delta = targetTop - win.viewport.scrollTop;
            if (delta > 0) smoothScrollBy(win.viewport, delta, 180);
          }
        });
      },
    });
    body.querySelector('.display-custom-host')!.appendChild(picker.root);
    onColorPicker?.(picker);
    body.querySelector<HTMLButtonElement>('[data-role="reset"]')?.addEventListener('click', (e) => {
      triggerButtonWithPress(e.currentTarget as HTMLButtonElement, () => applyPalette(DEFAULT_PALETTE));
    });
    body.querySelector<HTMLButtonElement>('[data-role="done"]')?.addEventListener('click', (e) => {
      triggerButtonWithPress(e.currentTarget as HTMLButtonElement, () => closeWindow('display'));
    });
    return body;
  }

  const page = PAGES[id];

  // Crisp System 7 header with faithful project/page logo (or Atkinson portrait on About Me)
  const header = document.createElement('div');
  header.className = id === 'about' ? 's7-page-header s7-page-header--about' : 's7-page-header';
  if (id === 'about') {
    const portraitBtn = document.createElement('button');
    portraitBtn.type = 'button';
    portraitBtn.className = 's7-about-portrait';
    portraitBtn.title = 'Open photo.jpg in Preview';
    portraitBtn.setAttribute('aria-label', 'Open full photo in Preview');
    const avatarCanvas = document.createElement('canvas');
    avatarCanvas.dataset.ditherSrc = './img/avatar.jpg';
    avatarCanvas.dataset.ditherCssSize = '80';
    portraitBtn.appendChild(avatarCanvas);
    portraitBtn.addEventListener('click', () => openWindow('photo', true));
    const avatarPx = ditherCanvasSize(80, true);
    renderAtkinsonPortrait(avatarCanvas, './img/avatar.jpg', avatarPx, avatarPx, palette.surface, palette.ink).catch(() => {});

    const titleWrap = document.createElement('div');
    titleWrap.className = 's7-about-title-wrap';
    const h1 = document.createElement('h1');
    h1.textContent = page.heading;
    const sub = document.createElement('div');
    sub.className = 's7-about-subtitle';
    sub.textContent = 'Product & Design Engineer';
    titleWrap.append(h1, sub);
    header.append(portraitBtn, titleWrap);
  } else {
    const badge = document.createElement('span');
    badge.className = 's7-page-logo';
    badge.setAttribute('aria-hidden', 'true');
    badge.innerHTML = ICON_SVGS[id];
    const h1 = document.createElement('h1');
    h1.textContent = page.heading;
    header.append(badge, h1);
  }
  body.appendChild(header);

  const lead = document.createElement('p');
  lead.textContent = page.lead;
  body.appendChild(lead);

  if (page.sections) {
    for (const sec of page.sections) {
      const h2 = document.createElement('h2');
      h2.textContent = sec.heading;
      body.appendChild(h2);
      if (sec.text) {
        const p = document.createElement('p');
        p.textContent = sec.text;
        body.appendChild(p);
      }
      if (sec.items) {
        const ul = document.createElement('ul');
        for (const text of sec.items) {
          const li = document.createElement('li');
          li.textContent = text;
          ul.appendChild(li);
        }
        body.appendChild(ul);
      }
    }
  }

  if (page.featuredProjects && page.featuredProjects.length > 0) {
    const h2 = document.createElement('h2');
    h2.textContent = 'Open Source';
    body.appendChild(h2);
    const ul = document.createElement('ul');
    ul.className = 's7-project-list';
    for (const proj of page.featuredProjects) {
      const li = document.createElement('li');
      const linkBtn = document.createElement('button');
      linkBtn.type = 'button';
      linkBtn.className = 's7-inline-link';
      linkBtn.textContent = proj.label;
      linkBtn.addEventListener('click', () => openWindow(proj.id, true));
      li.append(linkBtn, document.createTextNode(` (${proj.summary})`));
      ul.appendChild(li);
    }
    body.appendChild(ul);
  }

  if (page.links && page.links.length > 0) {
    const h2 = document.createElement('h2');
    h2.textContent = 'Links';
    body.appendChild(h2);
    const linksWrap = document.createElement('div');
    linksWrap.className = 's7-links';
    for (const link of page.links) {
      const row = document.createElement('div');
      row.className = 's7-link-row';
      const a = document.createElement('a');
      a.className = 's7-link';
      a.href = link.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = link.label;
      a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        openBrowserAt(link.href);
      });
      row.appendChild(a);
      linksWrap.appendChild(row);
    }
    body.appendChild(linksWrap);
  }

  const actions = document.createElement('div');
  actions.className = 's7-actions';
  if (page.embedUrl) {
    const openSiteBtn = document.createElement('button');
    openSiteBtn.type = 'button';
    openSiteBtn.className = 's7-btn';
    openSiteBtn.textContent = 'Open in MacWeb';
    openSiteBtn.addEventListener('click', () => {
      triggerButtonWithPress(openSiteBtn, () => openBrowserAt(page.embedUrl!));
    });
    actions.appendChild(openSiteBtn);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 's7-btn s7-btn-default';
  btn.textContent = page.buttonLabel ?? 'Close';
  btn.addEventListener('click', () => triggerButtonWithPress(btn, () => closeWindow(id)));
  actions.appendChild(btn);
  body.appendChild(actions);

  return body;
}

function navigateDesktopIcons(dir: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'): void {
  const entries = Array.from(iconEls.entries()).map(([id, el]) => {
    const r = el.getBoundingClientRect();
    return { id, el, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  });
  if (entries.length === 0) return;

  const current = selectedIcon ? entries.find((e) => e.id === selectedIcon) : null;
  if (!current) {
    const first = entries[0];
    selectIcon(first.id);
    first.el.focus();
    return;
  }

  let best: (typeof entries)[number] | null = null;
  let bestScore = Infinity;

  for (const cand of entries) {
    if (cand.id === current.id) continue;
    const dx = cand.cx - current.cx;
    const dy = cand.cy - current.cy;
    let primary = 0;
    let perp = 0;
    if (dir === 'ArrowRight') {
      if (dx <= 12) continue;
      primary = dx;
      perp = Math.abs(dy);
    } else if (dir === 'ArrowLeft') {
      if (dx >= -12) continue;
      primary = -dx;
      perp = Math.abs(dy);
    } else if (dir === 'ArrowDown') {
      if (dy <= 12) continue;
      primary = dy;
      perp = Math.abs(dx);
    } else {
      if (dy >= -12) continue;
      primary = -dy;
      perp = Math.abs(dx);
    }
    const score = primary + perp * 2.4;
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  if (best) {
    selectIcon(best.id);
    best.el.focus();
  }
}

function applyWindowRect(rec: WindowRecord): void {
  rec.el.style.left = `${snapToDevicePixel(rec.x)}px`;
  rec.el.style.top = `${snapToDevicePixel(rec.y)}px`;
  rec.el.style.width = `${snapToDevicePixel(rec.w)}px`;
  rec.el.style.height = `${snapToDevicePixel(rec.h)}px`;
}

function setActiveWindow(id: PageId | null, pushHistory = false): void {
  activeId = id;
  for (const w of windows) {
    const isAct = w.id === id;
    w.el.classList.toggle('is-active', isAct);
    if (isAct) {
      zCounter += 1;
      w.el.style.zIndex = String(zCounter);
      w.syncScroll();
    }
  }
  updateAppMenu();
  syncHash(pushHistory);
}

function defaultWindowSize(id: PageId, vw: number, vh: number): { w: number; h: number } {
  if (id === 'browser') return { w: Math.min(1060, vw - 140), h: Math.min(680, vh - 36) };
  if (id === 'photo') return { w: 460, h: 520 };
  if (id === 'calculator') return { w: 174, h: 274 };
  if (id === 'sound') return { w: 344, h: 236 };
  if (id === 'display') return { w: 380, h: 475 };
  if (id === 'trash') return { w: 470, h: 250 };
  if (id === 'about') return { w: 580, h: 580 };
  return { w: 580, h: 500 };
}

function openWindow(id: PageId, animate = true, browserUrl?: string, pushHistory = id === 'browser'): void {
  closeAllMenus();
  if (id === 'screensaver') {
    screensaver.open();
    return;
  }
  const existing = windows.find((w) => w.id === id);
  if (existing) {
    existing.shaded = false;
    existing.el.classList.remove('is-shaded');
    if (id === 'browser' && browserUrl && existing.browser) {
      existing.browser.navigate(browserUrl, true);
    }
    setActiveWindow(id);
    if (id === 'display') syncDisplayWindow();
    requestAnimationFrame(() => existing.syncScroll());
    return;
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight - MENUBAR_H;
  const isMobile = vw <= 640;
  const cascade = windows.length * 22;
  const def = defaultWindowSize(id, vw, vh);
  const fixedSize = id === 'calculator' || id === 'sound';
  const w =
    fixedSize
      ? def.w
      : isMobile
        ? Math.max(280, vw - 16)
        : Math.max(320, Math.min(def.w, vw - 32));
  const h =
    fixedSize
      ? def.h
      : isMobile
        ? Math.min(def.h + 60, vh - 16)
        : Math.max(200, Math.min(def.h, vh - 28));
  const x =
    id === 'calculator'
      ? isMobile
        ? 16
        : clamp(116, 12, Math.max(12, vw - w - 12))
      : isMobile
        ? Math.max(8, Math.floor((vw - w) / 2))
        : id === 'browser'
          ? clamp(Math.floor((vw - w) / 2) - 44, 12, Math.max(12, vw - w - 12))
          : clamp(Math.floor((vw - w) / 2) - 36 + cascade, 12, Math.max(12, vw - w - 12));
  const y =
    id === 'calculator'
      ? clamp(18, 12, Math.max(12, vh - h - 12))
      : isMobile
        ? 8
        : id === 'browser'
          ? clamp(14, 10, Math.max(10, vh - h - 10))
          : clamp(22 + cascade, 12, Math.max(12, vh - h - 12));

  const title = windowTitle(id);
  const metaText =
    id === 'display'
      ? 'Control Panel'
      : id === 'browser' || id === 'photo' || id === 'calculator' || id === 'sound'
        ? null
        : PAGES[id].meta;

  const mountWindow = () => {
    if (windows.some((win) => win.id === id)) {
      setActiveWindow(id);
      return;
    }

    const el = document.createElement('section');
    el.className =
      id === 'browser'
        ? 's7-window s7-window--browser'
        : id === 'photo'
          ? 's7-window s7-window--photo'
          : id === 'calculator'
            ? 's7-window s7-window--calculator'
            : 's7-window';
    if (id === 'sound') el.classList.add('s7-window--sound');
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', title);

    const titlebar = document.createElement('div');
    titlebar.className = 's7-titlebar';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 's7-win-btn s7-close';
    closeBtn.setAttribute('aria-label', `Close ${title}`);
    closeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    closeBtn.addEventListener('click', () => {
      if (prefersReducedMotion()) {
        closeWindow(id, false);
        return;
      }
      closeBtn.classList.add('is-bursting');
      window.setTimeout(() => {
        closeBtn.classList.remove('is-bursting');
        closeWindow(id, true);
      }, 75);
    });

    const titleSpan = document.createElement('span');
    titleSpan.className = 's7-title';
    titleSpan.textContent = title;

    if (id === 'calculator' || id === 'sound') {
      titlebar.append(closeBtn, titleSpan);
    } else {
      const zoomBtn = document.createElement('button');
      zoomBtn.type = 'button';
      zoomBtn.className = 's7-win-btn s7-zoom';
      zoomBtn.setAttribute('aria-label', `Zoom ${title}`);
      zoomBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
      zoomBtn.addEventListener('click', () => toggleZoom(id));
      titlebar.append(closeBtn, titleSpan, zoomBtn);
    }
    el.appendChild(titlebar);

    if (metaText) {
      const meta = document.createElement('div');
      meta.className = 's7-window-meta';
      meta.textContent = metaText;
      el.appendChild(meta);
    }

    let viewport: HTMLElement | null = null;
    let syncScroll = () => {};
    let resizeObserver: ResizeObserver | null = null;
    let browserCtrl: BrowserController | undefined;
    let calcCtrl: CalculatorController | undefined;
    let colorPickerCtrl: RetroColorPickerController | undefined;
    let grow: HTMLElement | null = null;

    if (id === 'browser') {
      const { root: browserRoot, controller } = buildBrowserContent(browserUrl);
      browserCtrl = controller;
      el.appendChild(browserRoot);
      grow = document.createElement('div');
      grow.className = 's7-grow s7-grow--corner';
      grow.setAttribute('aria-hidden', 'true');
      el.appendChild(grow);
    } else if (id === 'photo') {
      const { root: photoRoot, resizeObserver: photoRo } = buildPhotoViewerContent();
      resizeObserver = photoRo;
      el.appendChild(photoRoot);
      grow = document.createElement('div');
      grow.className = 's7-grow s7-grow--corner';
      grow.setAttribute('aria-hidden', 'true');
      el.appendChild(grow);
    } else if (id === 'sound') {
      el.appendChild(buildSoundPanel(() => closeWindow('sound')));
    } else if (id === 'calculator') {
      const { root: calcRoot, controller } = buildCalculatorContent();
      calcCtrl = controller;
      el.appendChild(calcRoot);
    } else {
      const main = document.createElement('div');
      main.className = 's7-window-main';

      viewport = document.createElement('div');
      viewport.className = 's7-scroll-viewport';
      viewport.appendChild(
        buildPageBody(id, (ctrl) => {
          colorPickerCtrl = ctrl;
        }),
      );

      const rail = document.createElement('div');
      rail.className = 's7-rail';
      const sb = createScrollbar(viewport);
      syncScroll = sb.sync;
      grow = document.createElement('div');
      grow.className = 's7-grow';
      grow.setAttribute('aria-hidden', 'true');
      rail.append(sb.scrollbarEl, grow);

      main.append(viewport, rail);
      el.appendChild(main);

      resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => syncScroll()) : null;
      resizeObserver?.observe(viewport);
    }

    const rec: WindowRecord = {
      id,
      el,
      viewport,
      syncScroll,
      resizeObserver,
      browser: browserCtrl,
      calculator: calcCtrl,
      colorPicker: colorPickerCtrl,
      x,
      y,
      w,
      h,
      shaded: false,
      zoomed: false,
      saved: null,
    };
    applyWindowRect(rec);

    el.addEventListener('pointerdown', () => setActiveWindow(id));
    el.addEventListener('focusin', () => {
      if (activeId !== id) setActiveWindow(id);
    });

    titlebar.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      setActiveWindow(id);
      const startX = e.clientX;
      const startY = e.clientY;
      const origX = rec.x;
      const origY = rec.y;
      el.classList.add('is-dragging');
      titlebar.setPointerCapture(e.pointerId);

      const onMove = (ev: PointerEvent) => {
        const maxX = Math.max(0, window.innerWidth - rec.w);
        const maxY = Math.max(0, window.innerHeight - MENUBAR_H - (rec.shaded ? 32 : rec.h));
        rec.x = clamp(origX + (ev.clientX - startX), 0, maxX);
        rec.y = clamp(origY + (ev.clientY - startY), 0, maxY);
        applyWindowRect(rec);
      };
      const onUp = () => {
        el.classList.remove('is-dragging');
        titlebar.removeEventListener('pointermove', onMove);
        titlebar.removeEventListener('pointerup', onUp);
        titlebar.removeEventListener('pointercancel', onUp);
      };
      titlebar.addEventListener('pointermove', onMove);
      titlebar.addEventListener('pointerup', onUp);
      titlebar.addEventListener('pointercancel', onUp);
    });

    titlebar.addEventListener('dblclick', () => {
      rec.shaded = !rec.shaded;
      rec.el.classList.toggle('is-shaded', rec.shaded);
      if (!rec.shaded) window.setTimeout(() => rec.syncScroll(), 140);
    });

    titlebar.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setActiveWindow(id);
      showContextMenu(e.clientX, e.clientY, [
        {
          kind: 'item',
          label: rec.shaded ? 'Unshade Window' : 'WindowShade',
          onSelect: () => {
            rec.shaded = !rec.shaded;
            rec.el.classList.toggle('is-shaded', rec.shaded);
            if (!rec.shaded) window.setTimeout(() => rec.syncScroll(), 140);
          },
        },
        {
          kind: 'item',
          label: rec.zoomed ? 'Restore Size' : 'Zoom Window',
          disabled: id === 'calculator' || id === 'sound',
          onSelect: () => toggleZoom(id),
        },
        { kind: 'sep' },
        { kind: 'item', label: 'Close Window', onSelect: () => closeWindow(id, true) },
        {
          kind: 'item',
          label: 'Close All',
          disabled: windows.length <= 1,
          onSelect: () => {
            for (const w of [...windows]) closeWindow(w.id, false);
          },
        },
      ]);
    });

    grow?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      setActiveWindow(id);
      const startX = e.clientX;
      const startY = e.clientY;
      const origW = rec.w;
      const origH = rec.h;
      el.classList.add('is-resizing');
      grow.setPointerCapture(e.pointerId);

      const onMove = (ev: PointerEvent) => {
        const maxW = Math.max(280, window.innerWidth - rec.x - 8);
        const maxH = Math.max(180, window.innerHeight - MENUBAR_H - rec.y - 8);
        rec.w = clamp(origW + (ev.clientX - startX), 280, maxW);
        rec.h = clamp(origH + (ev.clientY - startY), 180, maxH);
        rec.zoomed = false;
        rec.saved = null;
        applyWindowRect(rec);
        rec.syncScroll();
      };
      const onUp = () => {
        el.classList.remove('is-resizing');
        grow.removeEventListener('pointermove', onMove);
        grow.removeEventListener('pointerup', onUp);
        grow.removeEventListener('pointercancel', onUp);
      };
      grow.addEventListener('pointermove', onMove);
      grow.addEventListener('pointerup', onUp);
      grow.addEventListener('pointercancel', onUp);
    });

    windowsLayer.appendChild(el);
    windows.push(rec);
    setActiveWindow(id, pushHistory);
    if (id === 'display') syncDisplayWindow();
    requestAnimationFrame(() => rec.syncScroll());
  };

  if (animate) {
    playZoomRects(iconOriginRect(id), { left: x, top: y + MENUBAR_H, width: w, height: h }, mountWindow);
  } else {
    mountWindow();
  }
}

function closeWindow(id: PageId, animate = true): void {
  const idx = windows.findIndex((w) => w.id === id);
  if (idx === -1) return;
  const [removed] = windows.splice(idx, 1);
  const rect = removed.el.getBoundingClientRect();
  removed.resizeObserver?.disconnect();
  removed.browser?.destroy();
  removed.calculator?.destroy();
  removed.el.remove();
  const nextActive = windows.length ? windows[windows.length - 1].id : null;
  setActiveWindow(nextActive);

  if (animate) {
    playZoomRects(
      { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      iconOriginRect(id),
      () => {},
    );
  }
}

function toggleZoom(id: PageId): void {
  if (id === 'calculator' || id === 'sound') return;
  const rec = windows.find((w) => w.id === id);
  if (!rec) return;
  const fromRect = rec.el.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight - MENUBAR_H;

  let nextX = rec.x;
  let nextY = rec.y;
  let nextW = rec.w;
  let nextH = rec.h;

  if (!rec.zoomed) {
    rec.saved = { x: rec.x, y: rec.y, w: rec.w, h: rec.h };
    nextX = 8;
    nextY = 8;
    nextW = Math.max(280, vw - 16);
    nextH = Math.max(180, vh - 16);
    rec.zoomed = true;
    rec.shaded = false;
    rec.el.classList.remove('is-shaded');
  } else if (rec.saved) {
    nextW = Math.min(rec.saved.w, vw - 16);
    nextH = Math.min(rec.saved.h, vh - 16);
    nextX = clamp(rec.saved.x, 0, Math.max(0, vw - nextW));
    nextY = clamp(rec.saved.y, 0, Math.max(0, vh - nextH));
    rec.saved = null;
    rec.zoomed = false;
  }

  const apply = () => {
    rec.x = nextX;
    rec.y = nextY;
    rec.w = nextW;
    rec.h = nextH;
    applyWindowRect(rec);
    requestAnimationFrame(() => rec.syncScroll());
  };

  playZoomRects(
    { left: fromRect.left, top: fromRect.top, width: fromRect.width, height: fromRect.height },
    { left: nextX, top: nextY + MENUBAR_H, width: nextW, height: nextH },
    apply,
  );
}

function cleanUpDesktop(): void {
  layoutIcons();
  const vw = window.innerWidth;
  const vh = window.innerHeight - MENUBAR_H;
  windows.forEach((rec, i) => {
    rec.shaded = false;
    rec.zoomed = false;
    rec.saved = null;
    rec.el.classList.remove('is-shaded');
    const def = defaultWindowSize(rec.id, vw, vh);
    rec.w = Math.min(def.w, vw - 32);
    rec.h = Math.min(def.h, vh - 28);
    rec.x = clamp(Math.floor((vw - rec.w) / 2) - 36 + i * 22, 12, Math.max(12, vw - rec.w - 12));
    rec.y = clamp(24 + i * 22, 12, Math.max(12, vh - rec.h - 12));
    applyWindowRect(rec);
    requestAnimationFrame(() => rec.syncScroll());
  });
}

function tileWindows(): void {
  if (windows.length === 0) return;
  const resizable = windows.filter((w) => w.id !== 'calculator' && w.id !== 'sound');
  const calc = windows.find((w) => w.id === 'calculator');
  if (calc) {
    calc.shaded = false;
    calc.el.classList.remove('is-shaded');
    calc.x = window.innerWidth <= 640 ? 16 : 116;
    calc.y = 18;
    applyWindowRect(calc);
  }
  if (resizable.length === 0) return;
  const vw = window.innerWidth - 240; // leave desktop icons visible on right
  const usableW = vw >= 560 ? vw : window.innerWidth - 16;
  const vh = window.innerHeight - MENUBAR_H - 16;
  const cols = resizable.length === 1 ? 1 : 2;
  const rows = Math.ceil(resizable.length / cols);
  const gap = 10;
  const cellW = Math.max(280, Math.floor((usableW - gap * (cols + 1)) / cols));
  const cellH = Math.max(180, Math.floor((vh - gap * (rows + 1)) / rows));

  resizable.forEach((rec, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    rec.shaded = false;
    rec.zoomed = false;
    rec.saved = null;
    rec.el.classList.remove('is-shaded');
    rec.x = gap + c * (cellW + gap);
    rec.y = gap + r * (cellH + gap);
    rec.w = cellW;
    rec.h = cellH;
    applyWindowRect(rec);
    requestAnimationFrame(() => rec.syncScroll());
  });
}

// ---- Menu Bar with classic System 7 item blink ----------------------------

function closeContextMenu(): void {
  if (contextMenuEl) {
    contextMenuEl.remove();
    contextMenuEl = null;
  }
}

function closeAllMenus(): void {
  openMenu = null;
  menuBlinking = false;
  closeContextMenu();
  for (const wrap of Array.from(document.querySelectorAll<HTMLElement>('.menu-wrap'))) {
    wrap.querySelector('.menu-trigger')?.classList.remove('is-open');
    wrap.querySelector('.menu-trigger')?.setAttribute('aria-expanded', 'false');
    const dd = wrap.querySelector<HTMLElement>('.menu-dropdown');
    if (dd) dd.hidden = true;
  }
}

type CtxEntry =
  | { kind: 'sep' }
  | { kind: 'item'; label: string; disabled?: boolean; immediate?: boolean; onSelect: () => void };

function showContextMenu(clientX: number, clientY: number, entries: CtxEntry[]): void {
  closeAllMenus();
  const menu = document.createElement('div');
  menu.className = 'menu-dropdown s7-context-menu';
  menu.setAttribute('role', 'menu');

  for (const entry of entries) {
    if (entry.kind === 'sep') {
      const hr = document.createElement('hr');
      hr.className = 'menu-sep';
      menu.appendChild(hr);
      continue;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'menu-item';
    btn.setAttribute('role', 'menuitem');
    btn.textContent = entry.label;
    if (entry.disabled) btn.disabled = true;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (entry.immediate) {
        closeAllMenus();
        entry.onSelect();
      } else {
        blinkMenuItemAndRun(btn, entry.onSelect);
      }
    });
    menu.appendChild(btn);
  }

  document.body.appendChild(menu);
  contextMenuEl = menu;

  const rect = menu.getBoundingClientRect();
  const left = clamp(clientX, 6, Math.max(6, window.innerWidth - rect.width - 6));
  const top = clamp(clientY, MENUBAR_H + 4, Math.max(MENUBAR_H + 4, window.innerHeight - rect.height - 6));
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

function pageEmbedUrl(id: PageId | null): string | null {
  if (!id || !(id in PAGES)) return null;
  return PAGES[id as keyof typeof PAGES].embedUrl ?? null;
}

function showMenu(name: string): void {
  closeAllMenus();
  openMenu = name;
  const wrap = document.querySelector<HTMLElement>(`.menu-wrap[data-menu="${name}"]`);
  if (!wrap) return;
  if (name === 'file') {
    const closeWinBtn = wrap.querySelector<HTMLButtonElement>('[data-action="close-window"]');
    const closeAllBtn = wrap.querySelector<HTMLButtonElement>('[data-action="close-all"]');
    const previewBtn = wrap.querySelector<HTMLButtonElement>('[data-action="preview-active"]');
    if (closeWinBtn) closeWinBtn.disabled = windows.length === 0;
    if (closeAllBtn) closeAllBtn.disabled = windows.length === 0;
    if (previewBtn) previewBtn.disabled = !pageEmbedUrl(activeId);
  }
  if (name === 'view') {
    const tileBtn = wrap.querySelector<HTMLButtonElement>('[data-action="tile-windows"]');
    if (tileBtn) tileBtn.disabled = windows.length === 0;
  }
  if (name === 'view' || name === 'apple') {
    const supported = canDesktopFullscreen();
    for (const el of Array.from(wrap.querySelectorAll<HTMLElement>('[data-fullscreen-only]'))) {
      el.hidden = !supported;
    }
    const fsMenuBtn = wrap.querySelector<HTMLButtonElement>('[data-action="fullscreen"]');
    if (fsMenuBtn) fsMenuBtn.textContent = isDesktopFullscreen() ? 'Exit Full Screen' : 'Full Screen';
  }
  if (name === 'appmenu') updateAppMenu();
  wrap.querySelector('.menu-trigger')?.classList.add('is-open');
  wrap.querySelector('.menu-trigger')?.setAttribute('aria-expanded', 'true');
  const dd = wrap.querySelector<HTMLElement>('.menu-dropdown');
  if (dd) dd.hidden = false;
}

function blinkMenuItemAndRun(itemEl: HTMLButtonElement, fn: () => void): void {
  if (menuBlinking) return;
  if (prefersReducedMotion()) {
    closeAllMenus();
    fn();
    return;
  }
  menuBlinking = true;
  itemEl.classList.add('is-blinking');
  window.setTimeout(() => {
    itemEl.classList.remove('is-blinking');
    closeAllMenus();
    fn();
  }, 185);
}

function updateAppMenu(): void {
  appMenuDropdown.innerHTML = '';
  if (windows.length === 0) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'menu-item';
    btn.disabled = true;
    btn.textContent = 'Finder';
    appMenuDropdown.appendChild(btn);
    return;
  }
  for (const w of windows) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'menu-item';
    btn.setAttribute('role', 'menuitem');
    const check = document.createElement('span');
    check.className = 'menu-item-check';
    if (w.id === activeId) check.innerHTML = CHECK_SVG;
    const label = document.createElement('span');
    label.textContent = windowTitle(w.id);
    btn.classList.add('menu-item--checkable');
    btn.append(check, label);
    btn.addEventListener('click', () => {
      blinkMenuItemAndRun(btn, () => {
        w.shaded = false;
        w.el.classList.remove('is-shaded');
        setActiveWindow(w.id);
      });
    });
    appMenuDropdown.appendChild(btn);
  }
}

for (const wrap of Array.from(document.querySelectorAll<HTMLElement>('.menu-wrap'))) {
  const name = wrap.dataset.menu!;
  const trigger = wrap.querySelector<HTMLButtonElement>('.menu-trigger')!;
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (menuBlinking) return;
    if (openMenu === name) closeAllMenus();
    else showMenu(name);
  });
  trigger.addEventListener('pointerenter', () => {
    if (openMenu && !menuBlinking && openMenu !== name) showMenu(name);
  });
}

for (const item of Array.from(document.querySelectorAll<HTMLButtonElement>('.menu-item[data-action]'))) {
  item.addEventListener('click', () => {
    const action = item.dataset.action;
    const pageArg = item.dataset.page as PageId | undefined;
    if (action === 'fullscreen') {
      closeAllMenus();
      toggleDesktopFullscreen();
      return;
    }
    blinkMenuItemAndRun(item, () => {
      switch (action) {
        case 'calculator':
          openWindow('calculator', true);
          break;
        case 'sound':
          openWindow('sound');
          break;
        case 'display':
          openWindow('display');
          break;
        case 'browser':
          openWindow('browser');
          break;
        case 'screensaver':
          openWindow('screensaver');
          break;
        case 'open-page':
          if (pageArg && VALID_IDS.has(pageArg)) openWindow(pageArg);
          break;
        case 'open-selected':
          openWindow(selectedIcon ?? 'about');
          break;
        case 'preview-active': {
          const url = pageEmbedUrl(activeId);
          if (url) openBrowserAt(url);
          break;
        }
        case 'close-window':
          if (activeId) closeWindow(activeId);
          break;
        case 'close-all':
          for (const w of [...windows]) closeWindow(w.id, false);
          break;
        case 'clean-up':
          cleanUpDesktop();
          break;
        case 'tile-windows':
          tileWindows();
          break;
        case 'fullscreen':
          toggleDesktopFullscreen();
          break;
        case 'empty-trash':
          showSystemAlert('The Trash could not be emptied. Some of these side projects might still be useful someday.');
          break;
        case 'restart':
          for (const w of [...windows]) closeWindow(w.id, false);
          startBoot();
          break;
      }
    });
  });
}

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

// ---- Icon interactions: SINGLE-CLICK to open + drag & Trash Easter egg ----

for (const [id, el] of iconEls) {
  el.addEventListener('focus', () => selectIcon(id));
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      closeAllMenus();
      selectIcon(id);
      openWindow(id, true);
    }
  });
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    closeAllMenus();
    selectIcon(id);
    el.classList.add('is-pressing');

    const startX = e.clientX;
    const startY = e.clientY;
    const origLeft = parseFloat(el.style.left) || 0;
    const origTop = parseFloat(el.style.top) || 0;
    let moved = false;
    el.setPointerCapture(e.pointerId);

    const onMove = (ev: PointerEvent) => {
      if (!moved && (Math.abs(ev.clientX - startX) > 5 || Math.abs(ev.clientY - startY) > 5)) {
        moved = true;
        el.classList.remove('is-pressing');
      }
      if (!moved) return;
      const nx = clamp(origLeft + (ev.clientX - startX), 4, Math.max(4, window.innerWidth - 104));
      const ny = clamp(origTop + (ev.clientY - startY), 4, Math.max(4, window.innerHeight - MENUBAR_H - 86));
      el.style.left = `${nx}px`;
      el.style.top = `${ny}px`;

      if (id !== 'trash') {
        const trashEl = iconEls.get('trash');
        if (trashEl) {
          const r1 = el.getBoundingClientRect();
          const r2 = trashEl.getBoundingClientRect();
          const over = r1.left < r2.right && r1.right > r2.left && r1.top < r2.bottom && r1.bottom > r2.top;
          trashEl.classList.toggle('is-drop-target', over);
        }
      }
    };

    const onUp = () => {
      el.classList.remove('is-pressing');
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      const trashEl = iconEls.get('trash');
      trashEl?.classList.remove('is-drop-target');

      if (!moved) {
        openWindow(id, true);
        return;
      }

      if (id !== 'trash' && trashEl) {
        const r1 = el.getBoundingClientRect();
        const r2 = trashEl.getBoundingClientRect();
        const over = r1.left < r2.right && r1.right > r2.left && r1.top < r2.bottom && r1.bottom > r2.top;
        if (over) {
          el.style.left = `${origLeft}px`;
          el.style.top = `${origTop}px`;
          const label = DESKTOP_ITEMS.find((i) => i.id === id)?.label ?? id;
          showSystemAlert(`The item "${label}" could not be put in the Trash.`);
        }
      }
    };

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
  });
}

stage.addEventListener('pointerdown', (e) => {
  if (e.target === stage || e.target === iconsLayer) {
    closeAllMenus();
    selectIcon(null);
  }
});

// Contextual menu (classic Mac OS 8 style) on desktop & desktop icons
stage.addEventListener('contextmenu', (e) => {
  const target = e.target as HTMLElement | null;
  if (!target) return;

  // Keep native context menu inside window body / text inputs so users can copy text & links
  if (target.closest('.s7-window-body, .s7-browser, .s7-photo-viewer, .menubar')) {
    return;
  }

  const iconEl = target.closest<HTMLButtonElement>('.desktop-icon');
  if (iconEl) {
    e.preventDefault();
    const id = iconEl.dataset.iconId as PageId | undefined;
    if (!id) return;
    selectIcon(id);
    const items: CtxEntry[] = [{ kind: 'item', label: 'Open', onSelect: () => openWindow(id, true) }];
    const embedUrl = pageEmbedUrl(id);
    if (embedUrl) {
      items.push({
        kind: 'item',
        label: 'Open in MacWeb',
        onSelect: () => openBrowserAt(embedUrl),
      });
    }
    if (id === 'trash') {
      items.push({
        kind: 'item',
        label: 'Empty Trash...',
        onSelect: () => {
          showSystemAlert('The Trash could not be emptied. Some of these side projects might still be useful someday.');
        },
      });
    }
    items.push({ kind: 'sep' }, { kind: 'item', label: 'Clean Up Desktop', onSelect: () => cleanUpDesktop() });
    showContextMenu(e.clientX, e.clientY, items);
    return;
  }

  if (target === stage || target === iconsLayer) {
    e.preventDefault();
    showContextMenu(e.clientX, e.clientY, [
      { kind: 'item', label: 'Clean Up Desktop', onSelect: () => cleanUpDesktop() },
      { kind: 'item', label: 'Tile Open Windows', disabled: windows.length === 0, onSelect: () => tileWindows() },
      { kind: 'sep' },
      { kind: 'item', label: 'Calculator', onSelect: () => openWindow('calculator', true) },
      { kind: 'item', label: 'Display', onSelect: () => openWindow('display', true) },
      { kind: 'item', label: 'Sound', onSelect: () => openWindow('sound', true) },
      { kind: 'item', label: 'Screen Saver', onSelect: () => openWindow('screensaver') },
      { kind: 'item', label: 'MacWeb', onSelect: () => openWindow('browser', true) },
      ...(canDesktopFullscreen()
        ? [
            { kind: 'sep' as const },
            {
              kind: 'item' as const,
              label: isDesktopFullscreen() ? 'Exit Full Screen' : 'Full Screen',
              immediate: true,
              onSelect: () => toggleDesktopFullscreen(),
            },
          ]
        : []),
      { kind: 'sep' },
      {
        kind: 'item',
        label: 'Restart',
        onSelect: () => {
          for (const w of [...windows]) closeWindow(w.id, false);
          startBoot();
        },
      },
    ]);
  }
});

document.addEventListener('pointerdown', (e) => {
  if (contextMenuEl && !contextMenuEl.contains(e.target as Node)) {
    closeContextMenu();
  }
});

// ---- Clock ----------------------------------------------------------------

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

// ---- Boot & hash routing --------------------------------------------------

function openFromHashOrDefault(): void {
  const rawHash = window.location.hash;
  const parsedBrowser = parseBrowserHash(rawHash);
  if (parsedBrowser.isBrowser) {
    openWindow('browser', true, parsedBrowser.url, false);
    return;
  }
  const hash = rawHash.replace(/^#/, '').toLowerCase();
  if (hash && VALID_IDS.has(hash)) {
    openWindow(hash as PageId, true);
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

function finishBoot(): void {
  clearBootTimers();
  bootSplash.hidden = true;
  if (!booted) {
    booted = true;
    openFromHashOrDefault();
  }
}

function startBoot(): void {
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

bootSplash.addEventListener('click', finishBoot);

function handleHistoryLocation(): void {
  if (!booted) return;
  const rawHash = window.location.hash;
  const parsedBrowser = parseBrowserHash(rawHash);
  if (parsedBrowser.isBrowser) {
    const existing = windows.find((w) => w.id === 'browser');
    if (existing && existing.browser) {
      existing.shaded = false;
      existing.el.classList.remove('is-shaded');
      setActiveWindow('browser');
      if (existing.browser.getUrl() !== parsedBrowser.url) {
        existing.browser.navigate(parsedBrowser.url, false, true);
      }
    } else {
      openWindow('browser', false, parsedBrowser.url, false);
    }
    return;
  }
  const hash = rawHash.replace(/^#/, '').toLowerCase();
  if (hash && VALID_IDS.has(hash)) {
    if (activeId !== hash) openWindow(hash as PageId, false);
  }
}

window.addEventListener('popstate', handleHistoryLocation);
window.addEventListener('hashchange', handleHistoryLocation);

installInputSounds(() => !bootSplash.hidden);

window.addEventListener('keydown', (e) => {
  if (!bootSplash.hidden) {
    finishBoot();
    return;
  }
  if (e.target instanceof HTMLElement && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
    return;
  }
  if (activeAlertEl) {
    if (e.key === 'Tab') {
      e.preventDefault();
      activeAlertEl.querySelector<HTMLButtonElement>('.s7-btn-default')?.focus();
      return;
    }
    if (e.key === 'Escape' || e.key === 'Enter') {
      e.preventDefault();
      const okBtn = activeAlertEl.querySelector<HTMLButtonElement>('.s7-btn-default');
      if (okBtn) triggerButtonWithPress(okBtn, closeSystemAlert);
      else closeSystemAlert();
    }
    return;
  }
  if ((openMenu || contextMenuEl) && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    const menuEl =
      contextMenuEl ??
      document.querySelector<HTMLElement>(`.menu-wrap[data-menu="${openMenu}"] .menu-dropdown`);
    if (menuEl) {
      const items = Array.from(menuEl.querySelectorAll<HTMLButtonElement>('.menu-item:not(:disabled)'));
      if (items.length > 0) {
        e.preventDefault();
        const curIdx = items.indexOf(document.activeElement as HTMLButtonElement);
        const dir = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx = curIdx === -1 ? (dir === 1 ? 0 : items.length - 1) : (curIdx + dir + items.length) % items.length;
        items[nextIdx].focus();
      }
    }
    return;
  }
  if (
    !openMenu &&
    !contextMenuEl &&
    (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
    (!activeId || (document.activeElement instanceof HTMLElement && document.activeElement.classList.contains('desktop-icon')))
  ) {
    e.preventDefault();
    navigateDesktopIcons(e.key);
    return;
  }
  if (activeId === 'calculator' && !openMenu && !contextMenuEl) {
    const calcWin = windows.find((w) => w.id === 'calculator');
    if (calcWin?.calculator?.handleKeyDown(e)) return;
  }
  if (e.key === 'Escape') {
    if (openMenu || contextMenuEl) {
      closeAllMenus();
      return;
    }
    if (activeId) closeWindow(activeId, true);
    return;
  }
  if (e.key === 'Enter') {
    const focused = document.activeElement;
    if (focused instanceof HTMLButtonElement || focused instanceof HTMLAnchorElement) {
      // Let native button/link activation run when user navigated there via Tab
      return;
    }
    if (activeId) {
      const win = windows.find((w) => w.id === activeId);
      const defaultBtn = win?.el.querySelector<HTMLButtonElement>('.s7-btn-default');
      if (defaultBtn) {
        e.preventDefault();
        triggerButtonWithPress(defaultBtn, () => closeWindow(activeId!, true));
        return;
      }
    }
    if (selectedIcon && !activeId) {
      e.preventDefault();
      openWindow(selectedIcon, true);
    }
  }
});

let resizeTimer: number | null = null;
window.addEventListener('resize', () => {
  if (resizeTimer !== null) window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    resizeTimer = null;
    layoutIcons();
    const vw = window.innerWidth;
    const vh = window.innerHeight - MENUBAR_H;
    for (const rec of windows) {
      if (rec.id !== 'calculator' && rec.id !== 'sound') {
        rec.w = Math.min(rec.w, Math.max(280, vw - 16));
        rec.h = Math.min(rec.h, Math.max(180, vh - 16));
      }
      rec.x = clamp(rec.x, 0, Math.max(0, vw - rec.w));
      rec.y = clamp(rec.y, 0, Math.max(0, vh - (rec.shaded ? 32 : rec.h)));
      applyWindowRect(rec);
      rec.syncScroll();
    }
    refreshPortraitCanvases();
  }, 80);
});

// Re-snap window rects and re-dither portraits when moving across displays
// with different devicePixelRatio (e.g. 200% Retina <-> 125% Windows).
function watchDevicePixelRatio(): void {
  let mq: MediaQueryList | null = null;
  const attach = () => {
    const dpr = window.devicePixelRatio || 1;
    mq = window.matchMedia(`(resolution: ${dpr}dppx)`);
    mq.addEventListener?.(
      'change',
      () => {
        syncDevicePixelVars();
        layoutIcons();
        for (const rec of windows) applyWindowRect(rec);
        refreshPortraitCanvases();
        attach();
      },
      { once: true },
    );
  };
  attach();
}

// ---- Init -----------------------------------------------------------------

syncDevicePixelVars();
applyPalette(palette, followSystemTheme);
layoutIcons();
scheduleClock();
watchDevicePixelRatio();
startBoot();
