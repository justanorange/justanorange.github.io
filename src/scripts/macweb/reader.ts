import { renderMarkdown } from './markdown';
import { renderFallbackReader, type ReaderView } from './pages';
import { isValidHttpUrl, parseGithubRepo } from './urls';
import { EXT_ARROW_SVG, escapeHtml } from '../ui/html';

function parseDefuddleMarkdown(
  raw: string,
  fallbackTitle: string,
  fallbackUrl: string,
): { title: string; resolvedUrl: string; body: string } {
  let title = fallbackTitle;
  let resolvedUrl = fallbackUrl;
  let body = raw;
  const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (fm) {
    body = raw.slice(fm[0].length);
    for (const line of fm[1].split(/\r?\n/)) {
      const m = line.match(/^(title|source):\s*(.+)$/);
      if (!m) continue;
      let val = m[2].trim();
      if (val.startsWith('"') && val.endsWith('"')) {
        try {
          val = JSON.parse(val);
        } catch {
          val = val.slice(1, -1);
        }
      }
      if (m[1] === 'title' && val) title = val;
      if (m[1] === 'source' && isValidHttpUrl(val)) resolvedUrl = val;
    }
  }
  return { title, resolvedUrl, body };
}

type Article = {
  title: string;
  html: string;
  repo?: string;
};

const MAX_ARTICLES = 30;
const READER_TIMEOUT_MS = 12000;

function renderArticle({ fallback, statusBar }: ReaderView, url: string, article: Article): void {
  const { title, html, repo } = article;
  const variant = repo ? '' : ' s7-readme-shell--full';
  fallback.innerHTML = `
    <div class="s7-readme-shell${variant}">
      <div class="s7-readme-bar">
        <span class="s7-readme-repo">${escapeHtml(title)}</span>
        <a class="s7-browser-ext" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">
          <span>${repo ? 'Open on GitHub' : 'Open Original'}</span>${EXT_ARROW_SVG}
        </a>
      </div>
      <div class="s7-readme-body">${html}</div>
    </div>
  `;
  statusBar.textContent = repo ? 'GitHub README: ' + repo : 'Web Reader: ' + title;
}

/** Own a per-window article cache and request. Cancel before navigating or closing. */
export function createReader(view: ReaderView): {
  load: (url: string, reload: boolean, done: () => void) => Promise<void>;
  cancel: () => void;
} {
  const cache = new Map<string, Article>();
  let pending: AbortController | null = null;
  let timeout: number | undefined;

  function cancel(): void {
    window.clearTimeout(timeout);
    timeout = undefined;
    pending?.abort();
    pending = null;
  }

  async function load(url: string, reload: boolean, done: () => void): Promise<void> {
    if (reload) cache.delete(url);
    const cached = cache.get(url);
    if (cached) {
      renderArticle(view, url, cached);
      done();
      return;
    }

    const github = parseGithubRepo(url);
    const repo = github && github.owner + '/' + github.repo;
    const endpoint = repo
      ? 'https://raw.githubusercontent.com/' + repo + '/HEAD/README.md'
      : 'https://defuddle.md/' + url;
    const controller = new AbortController();
    pending = controller;
    timeout = window.setTimeout(() => {
      cancel();
      renderFallbackReader(view, url, 'This site took too long to respond in Web Reader.');
      done();
    }, READER_TIMEOUT_MS);

    try {
      const response = await fetch(endpoint, { signal: controller.signal });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const raw = await response.text();
      if (controller.signal.aborted) return;
      if (!repo && raw.trimStart().startsWith('{"error":')) {
        renderFallbackReader(view, url, 'This site blocked automated reading. Open it directly in a new tab.');
        return;
      }
      const { title, resolvedUrl, body } = repo
        ? { title: repo + ' / README.md', resolvedUrl: 'https://github.com/' + repo, body: raw }
        : parseDefuddleMarkdown(raw, new URL(url).hostname, url);
      const html = renderMarkdown(body, resolvedUrl, Boolean(repo));
      if (!html.trim()) {
        renderFallbackReader(view, url, 'This site returned no readable text for Web Reader.');
        return;
      }
      const article = { title, html, repo: repo ?? undefined };
      // README previews always read HEAD. Only ordinary Reader pages use the FIFO cache.
      if (!repo) {
        if (cache.size >= MAX_ARTICLES) {
          const oldest = cache.keys().next().value;
          if (oldest !== undefined) cache.delete(oldest);
        }
        cache.set(url, article);
      }
      renderArticle(view, url, article);
    } catch (err) {
      if (controller.signal.aborted) return;
      const reason = err instanceof Error && err.message === 'HTTP 429'
        ? 'Web Reader hit a temporary rate limit. Try again in a moment or open directly.'
        : 'Could not load this page in Web Reader. Open it directly in a new tab.';
      renderFallbackReader(view, url, reason);
    } finally {
      // A superseded request must leave its successor’s timer and overlay alone.
      if (pending === controller) {
        pending = null;
        window.clearTimeout(timeout);
        timeout = undefined;
        done();
      }
    }
  }

  return { load, cancel };
}
