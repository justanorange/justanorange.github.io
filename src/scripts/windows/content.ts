import type { PageId } from '../../data/pages';
import { buildPageBody } from '../apps/page';
import { buildPhotoViewerContent } from '../apps/photo';
import { buildTrashBody } from '../apps/trash';
import { buildCalculatorContent } from '../calculator';
import { palette } from '../display/palette';
import { buildDisplayPanel } from '../display/panel';
import { ditherCanvasSize, renderAtkinsonPortrait } from '../dither';
import { buildBrowserContent } from '../macweb/browser';
import { buildSoundPanel } from '../sound-panel';
import { createScrollbar } from '../ui/scrollbar';
import { type WindowActions, type WindowContent } from './types';

type ContentOptions = {
  browserUrl?: string;
  syncHash: (push: boolean) => void;
  actions: WindowActions;
};

/** Mount one application and return its resources to the window manager for cleanup. */
export function mountContent(
  id: Exclude<PageId, 'screensaver'>,
  el: HTMLElement,
  { actions, browserUrl, syncHash }: ContentOptions,
): { content: WindowContent; grow: HTMLElement | null } {
  const close = () => actions.closeWindow(id);
  const content: WindowContent = { syncScroll: () => {}, resizeObserver: null };
  if (id === 'sound') {
    el.appendChild(buildSoundPanel(close));
    return { content, grow: null };
  }
  if (id === 'calculator') {
    const { root, controller } = buildCalculatorContent();
    content.calculator = controller;
    el.appendChild(root);
    return { content, grow: null };
  }

  const grow = document.createElement('div');
  grow.className = 's7-grow';
  grow.setAttribute('aria-hidden', 'true');
  if (id === 'browser' || id === 'photo') {
    if (id === 'browser') {
      const { root, controller } = buildBrowserContent(browserUrl, syncHash);
      content.browser = controller;
      el.appendChild(root);
    } else {
      const photo = buildPhotoViewerContent();
      content.resizeObserver = photo.resizeObserver;
      content.refreshPortrait = photo.refreshPortrait;
      el.appendChild(photo.root);
    }
    grow.classList.add('s7-grow--corner');
    el.appendChild(grow);
    return { content, grow };
  }

  const main = document.createElement('div');
  main.className = 's7-window-main';
  const viewport = document.createElement('div');
  viewport.className = 's7-scroll-viewport';
  const scrollbar = createScrollbar(viewport);
  content.syncScroll = scrollbar.sync;
  content.destroyScrollbar = scrollbar.destroy;
  if (id === 'display') {
    const { body, picker } = buildDisplayPanel(viewport, scrollbar.sync, close);
    content.colorPicker = picker;
    viewport.appendChild(body);
  } else {
    viewport.appendChild(id === 'trash' ? buildTrashBody(close) : buildPageBody(id, actions));
  }

  const avatar = viewport.querySelector<HTMLCanvasElement>('.s7-about-portrait canvas');
  if (avatar) {
    content.refreshPortrait = () => {
      if (!avatar.clientWidth) return;
      const size = ditherCanvasSize(avatar.clientWidth, true);
      renderAtkinsonPortrait(avatar, './img/avatar.jpg', size, size, palette.surface, palette.ink).catch(() => {});
    };
  }
  const rail = document.createElement('div');
  rail.className = 's7-rail';
  rail.append(scrollbar.scrollbarEl, grow);
  main.append(viewport, rail);
  el.appendChild(main);

  if (typeof ResizeObserver !== 'undefined') {
    content.resizeObserver = new ResizeObserver(scrollbar.sync);
    content.resizeObserver.observe(viewport);
  }
  return { content, grow };
}
