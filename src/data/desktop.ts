import { type PageId } from './pages';

export type DesktopItem = {
  id: Exclude<PageId, 'calculator'>;
  label: string;
  column: 'left' | 'inner' | 'right';
  bottom?: boolean;
};

export const DESKTOP_ITEMS: DesktopItem[] = [
  // System apps (left group)
  { id: 'display', label: 'Display', column: 'left' },
  { id: 'sound', label: 'Sound', column: 'left' },
  { id: 'browser', label: 'Web', column: 'left' },
  { id: 'screensaver', label: 'Screen Saver', column: 'left' },
  // About me & projects (right group)
  { id: 'about', label: 'About Me', column: 'inner' },
  { id: 'photo', label: 'photo.jpg', column: 'inner' },
  { id: 'kranz', label: 'Kranz', column: 'right' },
  { id: 'floven', label: 'Floven', column: 'right' },
  { id: 'raylay', label: 'Raylay', column: 'right' },
  { id: 'rmp', label: 'RMP', column: 'right' },
  { id: 'trash', label: 'Trash', column: 'right', bottom: true },
];

const VALID_IDS = new Set<string>([...DESKTOP_ITEMS.map((item) => item.id), 'calculator']);

/** Accept only desktop items and the menu-only Calculator in hashes and data attributes. */
export function isPageId(value: string | undefined): value is PageId {
  return value !== undefined && VALID_IDS.has(value);
}
