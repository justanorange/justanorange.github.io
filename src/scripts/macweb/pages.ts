import { BROWSER_BOOKMARKS } from '../../data/bookmarks';
import { ICON_SVGS } from '../../data/icons';
import { PAGES } from '../../data/pages';
import { isValidHttpUrl } from './urls';
import { EXT_ARROW_SVG, escapeHtml } from '../ui/html';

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

export type ReaderView = {
  fallback: HTMLElement;
  statusBar: HTMLElement;
  navigate: (url: string) => void;
};

/** Keep the form local and open submitted searches in a new tab. */
export function renderGoogle({ fallback, statusBar }: ReaderView): void {
  fallback.innerHTML = `
    <div class="s7-google-page">
      <div class="s7-google-logo">Google!</div>
      <form class="s7-google-form">
        <p class="s7-google-caption">Search the web using Google!</p>
        <input type="search" class="s7-google-input" aria-label="Google Search" autocomplete="off" />
        <div class="s7-google-actions">
          <button type="submit" class="s7-btn s7-btn-default">Google Search</button>
          <a class="s7-btn s7-btn-ext" href="https://www.google.com" target="_blank" rel="noopener noreferrer"><span>Open Google</span>${EXT_ARROW_SVG}</a>
        </div>
      </form>
    </div>
  `;
  const gForm = fallback.querySelector<HTMLFormElement>('.s7-google-form');
  const gInput = fallback.querySelector<HTMLInputElement>('.s7-google-input');
  gForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = gInput?.value.trim() ?? '';
    gInput?.blur();
    const target = q ? `https://www.google.com/search?q=${encodeURIComponent(q)}` : 'https://www.google.com';
    window.open(target, '_blank', 'noopener,noreferrer');
  });
  statusBar.textContent = 'Google! (1998)';
}

/** Use the same project bookmarks as the toolbar. */
export function renderHomePage({ fallback, statusBar, navigate }: ReaderView): void {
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
      if (target) navigate(target);
    });
  }
  statusBar.textContent = 'Document: Home';
}

/** Prefer bundled project details, otherwise show the failure and a valid external link. */
export function renderFallbackReader({ fallback, statusBar, navigate }: ReaderView, url: string, reason: string): void {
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
        if (target) navigate(target);
      });
    }
    const copyBtn = fallback.querySelector<HTMLButtonElement>('[data-copy]');
    copyBtn?.addEventListener('click', async () => {
      copyBtn.disabled = true;
      try {
        await navigator.clipboard.writeText(copyBtn.dataset.copy ?? '');
        copyBtn.textContent = 'Copied';
      } catch {
        copyBtn.textContent = 'Copy failed';
      }
      window.setTimeout(() => {
        copyBtn.textContent = 'Copy';
        copyBtn.disabled = false;
      }, 1200);
    });
    statusBar.textContent = `Web Reader: ${reader.title}`;
  } else {
    const validHttp = isValidHttpUrl(url);
    const actionHtml = validHttp
      ? `<a class="s7-btn s7-btn-ext s7-btn-default" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"><span>Open in New Tab</span>${EXT_ARROW_SVG}</a>`
      : '';
    fallback.innerHTML = `
      <div class="s7-browser-fallback-card">
        <div class="s7-browser-fallback-title">${validHttp ? 'External Site' : 'Invalid Address'}</div>
        <p>${escapeHtml(reason)}</p>
        <p class="s7-browser-fallback-url">${escapeHtml(url)}</p>
        ${actionHtml}
      </div>
    `;
    statusBar.textContent = validHttp ? 'External site (open in a new tab)' : 'Invalid address';
  }
}
