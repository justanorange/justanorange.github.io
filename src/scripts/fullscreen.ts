const fsDoc = document as Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};
const fsRoot = document.documentElement as HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

/** Check document permission even when the browser exposes the request method. */
export function canFullscreen(): boolean {
  if (typeof fsRoot.requestFullscreen === 'function') return fsDoc.fullscreenEnabled !== false;
  return typeof fsRoot.webkitRequestFullscreen === 'function' && fsDoc.webkitFullscreenEnabled !== false;
}

/** Include full screen entered outside the screen saver. */
export function isFullscreen(): boolean {
  return Boolean(fsDoc.fullscreenElement || fsDoc.webkitFullscreenElement);
}

/** Use the prefixed methods on older WebKit. The browser can reject a request even after a gesture. */
export async function setFullscreen(enabled: boolean): Promise<void> {
  if (enabled) {
    if (fsRoot.requestFullscreen) await fsRoot.requestFullscreen();
    else await fsRoot.webkitRequestFullscreen?.();
  } else if (fsDoc.exitFullscreen) {
    await fsDoc.exitFullscreen();
  } else {
    await fsDoc.webkitExitFullscreen?.();
  }
}
