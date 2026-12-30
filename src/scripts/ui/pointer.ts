/** Track one pointer until release or cancellation. Losing capture ends the gesture too. */
export function trackPointer(
  element: HTMLElement,
  start: PointerEvent,
  move: (event: PointerEvent) => void,
  finish?: (event: PointerEvent) => void,
): void {
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const { pointerId } = start;
  const stop = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    listeners.abort();
    finish?.(event);
  };

  element.setPointerCapture(pointerId);
  element.addEventListener('pointermove', (event) => {
    if (event.pointerId === pointerId) move(event);
  }, options);
  element.addEventListener('pointerup', stop, options);
  element.addEventListener('pointercancel', stop, options);
  element.addEventListener('lostpointercapture', stop, options);
}
