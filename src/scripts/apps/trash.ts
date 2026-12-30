import { showSystemAlert } from '../ui/alert';
import { escapeHtml } from '../ui/html';
import { showContextMenu } from '../ui/menus';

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

/** Show the same intentionally unsuccessful Trash action from every menu. */
export function emptyTrash(): void {
  showSystemAlert('The Trash could not be emptied. Some of these side projects might still be useful someday.');
}

/** Keep selection local to this window and route file actions through the system alert. */
export function buildTrashBody(close: () => void): HTMLElement {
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
    const open = () => showSystemAlert(`The document "${file.name}" could not be opened, because it is in the Trash.`);
    btn.addEventListener('click', () => {
      for (const b of itemBtns) b.classList.toggle('is-selected', b === btn);
      open();
    });
    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      for (const b of itemBtns) b.classList.toggle('is-selected', b === btn);
      showContextMenu(e.clientX, e.clientY, [
        {
          kind: 'item',
          label: 'Open',
          onSelect: open,
        },
        {
          kind: 'item',
          label: 'Put Away',
          onSelect: () =>
            showSystemAlert(`"${file.name}" could not be put away. Honestly, it is better off in the Trash.`),
        },
        { kind: 'sep' },
        { kind: 'item', label: 'Empty Trash...', onSelect: emptyTrash },
      ]);
    });
    itemBtns.push(btn);
    grid.appendChild(btn);
  }
  body.appendChild(grid);

  body.addEventListener('contextmenu', (e) => {
    if (e.target instanceof Element && e.target.closest('.s7-trash-icon')) return;
    e.preventDefault();
    e.stopPropagation();
    for (const b of itemBtns) b.classList.remove('is-selected');
    showContextMenu(e.clientX, e.clientY, [
      { kind: 'item', label: 'Empty Trash...', onSelect: emptyTrash },
      { kind: 'sep' },
      { kind: 'item', label: 'Close Window', onSelect: close },
    ]);
  });

  return body;
}
