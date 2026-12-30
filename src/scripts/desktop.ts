import { installBoot, startBoot } from './desktop/boot';
import { installDesktopContextMenu, installIconInteractions } from './desktop/interaction';
import { installKeyboard } from './desktop/keyboard';
import { installMenuBar } from './desktop/menu-bar';
import { installStatusItems } from './desktop/status';
import { installViewport } from './desktop/viewport';
import { initializePalette } from './display/palette';
import { installMenuDismissal } from './ui/menus';
import { refreshPortraitCanvases, syncDisplay } from './windows/manager';

// The Astro page loads this entry once, after the desktop shell is in the DOM.
initializePalette(syncDisplay, refreshPortraitCanvases);
installMenuDismissal();
installMenuBar();
installStatusItems();
installIconInteractions();
installDesktopContextMenu();
installViewport();
installBoot();
installKeyboard();
startBoot();
