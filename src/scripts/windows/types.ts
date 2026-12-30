import type { PageId } from '../../data/pages';
import type { CalculatorController } from '../calculator';
import type { RetroColorPickerController } from '../color-picker';
import type { BrowserController } from '../macweb/browser';

export type WindowActions = {
  openWindow: (id: PageId, animate?: boolean) => void;
  closeWindow: (id: PageId, animate?: boolean) => void;
  openBrowserAt: (url: string) => void;
};

export type WindowBounds = { x: number; y: number; w: number; h: number };

export type WindowContent = {
  syncScroll: () => void;
  destroyScrollbar?: () => void;
  refreshPortrait?: () => void;
  resizeObserver: ResizeObserver | null;
  browser?: BrowserController;
  calculator?: CalculatorController;
  colorPicker?: RetroColorPickerController;
};

export type WindowRecord = WindowBounds & WindowContent & {
  id: Exclude<PageId, 'screensaver'>;
  el: HTMLElement;
  shaded: boolean;
  zoomed: boolean;
  saved: WindowBounds | null;
};
