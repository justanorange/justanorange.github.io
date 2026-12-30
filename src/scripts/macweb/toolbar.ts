import { BROWSER_BOOKMARKS } from '../../data/bookmarks';
import { HOME_URL, isValidHttpUrl } from './urls';
import { EXT_ARROW_SVG } from '../ui/html';

const NAV_BACK_SVG = `<svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" aria-hidden="true"><polygon points="8.5,2 3.5,6 8.5,10"/></svg>`;
const NAV_FWD_SVG = `<svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" aria-hidden="true"><polygon points="3.5,2 8.5,6 3.5,10"/></svg>`;
const NAV_HOME_SVG = `<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="miter" aria-hidden="true"><path d="M1.5 6.2 L6 2 L10.5 6.2"/><path d="M3 5.4 V10 H9 V5.4"/></svg>`;
const NAV_RELOAD_SVG = `<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" aria-hidden="true"><path d="M9.4 6A3.4 3.4 0 1 1 8.3 3.5"/><polygon points="9.8,1.5 9.8,4.6 6.7,4.6" fill="currentColor" stroke="none"/></svg>`;

function navButton(label: string, svg: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 's7-browser-nav-btn';
  button.innerHTML = svg;
  button.title = label;
  button.setAttribute('aria-label', label);
  return button;
}

/** Bind address entry and bookmarks while leaving history to the browser controller. */
export function buildToolbar(navigate: (url: string) => void): {
  toolbar: HTMLElement;
  bookmarksBar: HTMLElement;
  backBtn: HTMLButtonElement;
  fwdBtn: HTMLButtonElement;
  reloadBtn: HTMLButtonElement;
  updateAddress: (url: string) => void;
} {
  const toolbar = document.createElement('div');
  toolbar.className = 's7-browser-toolbar';
  const backBtn = navButton('Back', NAV_BACK_SVG);
  const fwdBtn = navButton('Forward', NAV_FWD_SVG);
  const reloadBtn = navButton('Reload', NAV_RELOAD_SVG);
  const homeBtn = navButton('Home', NAV_HOME_SVG);

  const urlForm = document.createElement('form');
  urlForm.className = 's7-browser-form';
  const urlLabel = document.createElement('span');
  urlLabel.className = 's7-browser-loc-label';
  urlLabel.textContent = 'Location:';
  const urlInput = document.createElement('input');
  urlInput.type = 'text';
  urlInput.className = 's7-browser-url';
  urlInput.inputMode = 'url';
  urlInput.enterKeyHint = 'go';
  urlInput.autocomplete = 'off';
  urlInput.spellcheck = false;
  urlInput.setAttribute('autocapitalize', 'none');
  urlInput.setAttribute('autocorrect', 'off');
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
    btn.addEventListener('click', () => navigate(bm.url));
    bookmarksBar.appendChild(btn);
    bmBtns.push({ url: bm.url, btn });
  }

  homeBtn.addEventListener('click', () => {
    navigate(HOME_URL);
  });
  urlForm.addEventListener('submit', (e) => {
    e.preventDefault();
    urlInput.blur();
    navigate(urlInput.value);
  });

  function updateAddress(url: string): void {
    urlInput.value = url;
    const validHttp = isValidHttpUrl(url);
    openExtBtn.hidden = url === HOME_URL || !validHttp;
    openExtBtn.href = validHttp ? url : '#';
    for (const item of bmBtns) {
      item.btn.classList.toggle('is-active', item.url === url);
    }
  }
  return { toolbar, bookmarksBar, backBtn, fwdBtn, reloadBtn, updateAddress };
}
