import { renderFallbackReader, renderGoogle, renderHomePage } from './pages';
import { createReader } from './reader';
import { buildToolbar } from './toolbar';
import { HOME_URL, isGoogleHome, isUrlEmbeddable, isValidHttpUrl, normalizeUrl } from './urls';

type Navigation = 'push' | 'move' | 'restore' | 'reload';

export type BrowserController = {
  navigate: (url: string, mode?: Navigation) => void;
  getUrl: () => string;
  getHistoryIndex: () => number;
  destroy: () => void;
};

/** Keep history local to this window. Destroy aborts loads and detaches live frames. */
export function buildBrowserContent(
  initialUrl: string | undefined,
  syncHash: (push: boolean) => void,
): { root: HTMLElement; controller: BrowserController } {
  const root = document.createElement('div');
  root.className = 's7-browser';
  const { toolbar, bookmarksBar, backBtn, fwdBtn, reloadBtn, updateAddress } = buildToolbar(navigate);
  const stageWrap = document.createElement('div');
  stageWrap.className = 's7-browser-stage';

  let iframe: HTMLIFrameElement | null = null;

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
  fallback.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target instanceof Element && e.target.closest<HTMLAnchorElement>('a.s7-link[data-macweb-nav]');
    if (!link) return;
    const href = link.getAttribute('href');
    if (!href || !/^https?:\/\//i.test(href)) return;
    e.preventDefault();
    navigate(href);
  });

  stageWrap.append(loadingOverlay, fallback);

  const statusBar = document.createElement('div');
  statusBar.className = 's7-browser-status';
  statusBar.textContent = 'Document: Ready';

  root.append(toolbar, bookmarksBar, stageWrap, statusBar);

  // Closing MacWeb discards this stack. Check saved positions against the URL on return.
  const historyStack: string[] = [];
  let historyIdx = -1;
  let currentUrl = HOME_URL;
  const view = { fallback, statusBar, navigate };
  const reader = createReader(view);
  let mounted = false;
  let loadTimer: number | undefined;

  function stopLoading(): void {
    reader.cancel();
    window.clearTimeout(loadTimer);
    loadTimer = undefined;
    iframe?.remove();
    iframe = null;
  }

  function showPage(): void {
    loadingOverlay.hidden = true;
    fallback.hidden = false;
  }

  const updateNavButtons = () => {
    backBtn.disabled = historyIdx <= 0;
    fwdBtn.disabled = historyIdx < 0 || historyIdx >= historyStack.length - 1;
  };

  function navigate(rawUrl: string, mode: Navigation = 'push'): void {
    const pushHistory = mode === 'push';
    const fromPopstate = mode === 'restore';
    const url = normalizeUrl(rawUrl);
    const changed = url !== currentUrl;
    if (fromPopstate) {
      // The same URL can occur more than once. A reopened window may have a different stack.
      const saved: unknown = window.history.state?.index;
      historyIdx = typeof saved === 'number' && historyStack[saved] === url ? saved : historyStack.lastIndexOf(url);
      if (historyIdx < 0) {
        historyStack.push(url);
        historyIdx = historyStack.length - 1;
      }
      if (!changed) {
        updateNavButtons();
        return;
      }
    }
    currentUrl = url;
    stopLoading();
    fallback.scrollTop = 0;
    if (pushHistory && historyStack[historyIdx] !== url) {
      historyStack.splice(historyIdx + 1);
      historyStack.push(url);
      historyIdx = historyStack.length - 1;
    }
    if (!fromPopstate && mounted) syncHash(pushHistory && changed);
    updateAddress(url);
    updateNavButtons();

    if (url === HOME_URL) {
      showPage();
      renderHomePage(view);
      return;
    }
    if (!isValidHttpUrl(url)) {
      showPage();
      renderFallbackReader(view, url, 'Enter a valid http:// or https:// web address.');
      return;
    }
    if (isGoogleHome(url)) {
      showPage();
      renderGoogle(view);
      return;
    }

    fallback.hidden = true;
    const hostLabel = new URL(url).hostname;
    loadingTextEl.textContent = `Connecting to ${hostLabel}...`;
    loadingOverlay.hidden = false;
    statusBar.textContent = `Loading ${url}...`;
    if (!isUrlEmbeddable(url)) {
      void reader.load(url, mode === 'reload', showPage);
      return;
    }
    const frame = document.createElement('iframe');
    iframe = frame;
    frame.className = 's7-browser-frame';
    frame.title = 'Web live preview';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
    frame.referrerPolicy = 'no-referrer';
    frame.addEventListener('load', () => {
      if (iframe !== frame) return;
      window.clearTimeout(loadTimer);
      loadTimer = undefined;
      loadingOverlay.hidden = true;
      statusBar.textContent = 'Document: Done';
    });
    frame.src = url;
    stageWrap.prepend(frame);
    loadTimer = window.setTimeout(() => {
      loadTimer = undefined;
      loadingOverlay.hidden = true;
      statusBar.textContent = 'Still loading. Try Reload or Open in new tab.';
    }, 6000);
  }

  backBtn.addEventListener('click', () => {
    if (historyIdx > 0) {
      historyIdx -= 1;
      navigate(historyStack[historyIdx], 'move');
    }
  });
  fwdBtn.addEventListener('click', () => {
    if (historyIdx < historyStack.length - 1) {
      historyIdx += 1;
      navigate(historyStack[historyIdx], 'move');
    }
  });
  reloadBtn.addEventListener('click', () => {
    if (historyIdx >= 0) navigate(historyStack[historyIdx], 'reload');
  });

  navigate(initialUrl || HOME_URL);
  mounted = true;

  return {
    root,
    controller: { navigate, getUrl: () => currentUrl, getHistoryIndex: () => historyIdx, destroy: stopLoading },
  };
}
