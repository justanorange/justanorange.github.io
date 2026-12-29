// Authentic 1984 Apple Bill Atkinson 1-bit error-diffusion dithering
// Automatically maps light/dark tones to the lighter/darker color of the active
// theme so portraits never invert into a negative on dark themes.

type Rgb = [number, number, number];

function hexToRgb(hex: string): Rgb {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function luma(rgb: Rgb): number {
  return 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();

function loadImage(src: string): Promise<HTMLImageElement> {
  let p = imageCache.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => {
        imageCache.delete(src);
        reject(new Error(`Failed to load ${src}`));
      };
      img.src = src;
    });
    imageCache.set(src, p);
  }
  return p;
}

export async function renderAtkinsonPortrait(
  canvas: HTMLCanvasElement,
  src: string,
  width: number,
  height: number,
  surfaceHex: string,
  inkHex: string,
): Promise<void> {
  const img = await loadImage(src);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Draw source centered-cover into canvas to sample grayscale luminance
  const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  const dx = (width - drawW) / 2;
  const dy = (height - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const gray = new Float32Array(width * height);

  // Convert to luminance with gentle contrast lift for crisp facial features
  for (let i = 0; i < gray.length; i++) {
    const o = i * 4;
    const raw = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
    gray[i] = Math.max(0, Math.min(255, (raw - 128) * 1.14 + 132));
  }

  // Always map bright image areas to the lighter theme color and shadows to the darker one
  const rgbSurface = hexToRgb(surfaceHex);
  const rgbInk = hexToRgb(inkHex);
  const lightRgb = luma(rgbSurface) >= luma(rgbInk) ? rgbSurface : rgbInk;
  const darkRgb = luma(rgbSurface) >= luma(rgbInk) ? rgbInk : rgbSurface;

  // Bill Atkinson dithering: diffuses 6/8 of quantization error to 6 neighbors
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const idx = row + x;
      const oldVal = gray[idx];
      const isLight = oldVal >= 128;
      const newVal = isLight ? 255 : 0;
      const err = (oldVal - newVal) / 8;

      const rgb = isLight ? lightRgb : darkRgb;
      const o = idx * 4;
      data[o] = rgb[0];
      data[o + 1] = rgb[1];
      data[o + 2] = rgb[2];
      data[o + 3] = 255;

      if (x + 1 < width) gray[idx + 1] += err;
      if (x + 2 < width) gray[idx + 2] += err;
      if (y + 1 < height) {
        const nextRow = row + width;
        if (x > 0) gray[nextRow + x - 1] += err;
        gray[nextRow + x] += err;
        if (x + 1 < width) gray[nextRow + x + 1] += err;
      }
      if (y + 2 < height) {
        gray[row + width * 2 + x] += err;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}
