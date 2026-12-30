import { ICON_SVGS } from '../../data/icons';
import { PAGES } from '../../data/pages';
import { triggerButtonWithPress } from '../ui/motion';
import type { WindowActions } from '../windows/types';

/** Build portfolio content and delegate window commands to the desktop. */
export function buildPageBody(id: Exclude<keyof typeof PAGES, 'trash'>, commands: WindowActions): HTMLElement {
  const { openWindow, closeWindow, openBrowserAt } = commands;
  const body = document.createElement('div');
  body.className = 's7-window-body';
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
    portraitBtn.appendChild(avatarCanvas);
    portraitBtn.addEventListener('click', () => openWindow('photo', true));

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
  const { embedUrl } = page;
  if (embedUrl) {
    const openSiteBtn = document.createElement('button');
    openSiteBtn.type = 'button';
    openSiteBtn.className = 's7-btn';
    openSiteBtn.textContent = 'Open in Web';
    openSiteBtn.addEventListener('click', () => {
      triggerButtonWithPress(openSiteBtn, () => openBrowserAt(embedUrl));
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
