import { hsvToRgb, type HSV } from '../ui/colors';
import { clamp } from '../ui/geometry';

const WHEEL_SIZE = 128;
const WHEEL_RADIUS = WHEEL_SIZE / 2 - 2;

/** Rasterize on first use and convert pointer coordinates using the displayed wheel size. */
export function createColorWheel(): {
  wheelWrap: HTMLElement;
  draw: (hsv: HSV) => void;
  pick: (clientX: number, clientY: number, value: number) => HSV;
} {
  // Classic Macintosh Color Wheel
  const wheelWrap = document.createElement('div');
  wheelWrap.className = 's7-cp-wheel-wrap';
  const wheelCanvas = document.createElement('canvas');
  wheelCanvas.className = 's7-cp-wheel';
  wheelCanvas.width = WHEEL_SIZE;
  wheelCanvas.height = WHEEL_SIZE;
  const wheelCtx = wheelCanvas.getContext('2d');
  const wheelCross = document.createElement('div');
  wheelCross.className = 's7-cp-crosshair';
  wheelWrap.append(wheelCanvas, wheelCross);
  let wheelDrawn = false;

  const drawWheel = () => {
    if (!wheelCtx || wheelDrawn) return;
    wheelDrawn = true;

    const img = wheelCtx.createImageData(WHEEL_SIZE, WHEEL_SIZE);
    const data = img.data;
    const cx = WHEEL_SIZE / 2;
    const cy = WHEEL_SIZE / 2;

    for (let y = 0; y < WHEEL_SIZE; y++) {
      for (let x = 0; x < WHEEL_SIZE; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.hypot(dx, dy);
        const idx = (y * WHEEL_SIZE + x) * 4;
        if (dist <= WHEEL_RADIUS + 0.5) {
          const s = clamp(dist / WHEEL_RADIUS, 0, 1);
          let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
          if (angle < 0) angle += 360;
          const [r, g, b] = hsvToRgb(angle, s, 1);
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = dist > WHEEL_RADIUS - 0.5 ? Math.round((WHEEL_RADIUS + 0.5 - dist) * 255) : 255;
        } else {
          data[idx + 3] = 0;
        }
      }
    }
    wheelCtx.putImageData(img, 0, 0);
  };

  function pick(clientX: number, clientY: number, value: number): HSV {
    const rect = wheelCanvas.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = (Math.min(rect.width, rect.height) / 2) * (WHEEL_RADIUS / (WHEEL_SIZE / 2));
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const s = clamp(dist / Math.max(1, radius), 0, 1);
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angle < 0) angle += 360;
    return { h: angle, s, v: value === 0 ? 0.5 : value };
  }

  function draw(hsv: HSV): void {
    drawWheel();

    // Position crosshair on wheel
    const rad = (hsv.h * Math.PI) / 180;
    const px = WHEEL_SIZE / 2 + Math.cos(rad) * hsv.s * WHEEL_RADIUS;
    const py = WHEEL_SIZE / 2 + Math.sin(rad) * hsv.s * WHEEL_RADIUS;
    wheelCross.style.left = `${(px / WHEEL_SIZE) * 100}%`;
    wheelCross.style.top = `${(py / WHEEL_SIZE) * 100}%`;
  }

  return { wheelWrap, draw, pick };
}
