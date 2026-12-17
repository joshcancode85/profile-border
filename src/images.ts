import type { Picture } from './render';

const MAX_EDGE = 2048;

async function decode(blob: Blob): Promise<{ draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; width: number; height: number; release: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        release: () => bitmap.close(),
      };
    } catch {
      // Fall back to <img>, which some browsers decode more formats with.
    }
  }

  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
  return {
    width: img.naturalWidth,
    height: img.naturalHeight,
    draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
    release: () => URL.revokeObjectURL(url),
  };
}

/** Decodes an image the right way up and downscales it so the long edge is at most 2048px. */
async function toCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const decoded = await decode(blob);
  try {
    if (!decoded.width || !decoded.height) throw new Error('Empty image');
    const scale = Math.min(1, MAX_EDGE / Math.max(decoded.width, decoded.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(decoded.width * scale);
    canvas.height = Math.round(decoded.height * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    // Stored as JPEG, so give transparent images a white background rather than black.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    decoded.draw(ctx, canvas.width, canvas.height);
    return canvas;
  } finally {
    decoded.release();
  }
}

const asPicture = (canvas: HTMLCanvasElement): Picture => ({
  source: canvas,
  width: canvas.width,
  height: canvas.height,
});

/** Loads a user-chosen file, returning the picture plus a compact copy to store. */
export async function importImage(file: Blob): Promise<{ picture: Picture; blob: Blob | null }> {
  const canvas = await toCanvas(file);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  return { picture: asPicture(canvas), blob };
}

/** Loads a previously stored image. */
export async function restoreImage(blob: Blob): Promise<Picture> {
  return asPicture(await toCanvas(blob));
}
