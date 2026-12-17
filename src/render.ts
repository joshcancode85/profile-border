import { resolvedTextColor, type Settings } from './state';

export const S = 1024;

export interface Picture {
  source: CanvasImageSource;
  width: number;
  height: number;
}

export interface Images {
  photo: Picture | null;
  cover: Picture | null;
}

const FONT_STACK = 'Figtree, system-ui, sans-serif';
const MIN_FONT_SIZE = 14;

export function layout(s: Settings) {
  const m = 0.05 * S;
  const bandH = 0.19 * S;
  const bookW = (s.bookSize / 100) * S;
  const bookH = bookW * 1.5;
  const book = {
    x: s.side === 'right' ? S - m - bookW : m,
    y: S - 0.8 * m - bookH,
    w: bookW,
    h: bookH,
  };
  const pad = 0.022 * S;
  const tab = { x: book.x - pad, y: book.y - pad, w: bookW + 2 * pad, radius: 0.03 * S };
  const textLeft = s.side === 'right' ? m : tab.x + tab.w + 0.6 * m;
  const textRight = s.side === 'right' ? tab.x - 0.6 * m : S - m;
  return { m, bandY: S - bandH, bandH, book, tab, textLeft, textRight };
}

/** Size of the photo as drawn, in canvas pixels. The placeholder behaves like a square photo. */
function photoSize(s: Settings, photo: Picture | null) {
  const w = photo?.width ?? S;
  const h = photo?.height ?? S;
  const scale = Math.max(S / w, S / h) * s.zoom;
  return { w: w * scale, h: h * scale };
}

/** Limits pan so the photo always covers the whole canvas. */
export function clampOffsets(s: Settings, photo: Picture | null) {
  const { w, h } = photoSize(s, photo);
  const maxX = Math.max(0, (w - S) / 2) / S;
  const maxY = Math.max(0, (h - S) / 2) / S;
  return {
    offsetX: Math.min(maxX, Math.max(-maxX, s.offsetX)),
    offsetY: Math.min(maxY, Math.max(-maxY, s.offsetY)),
  };
}

export function render(ctx: CanvasRenderingContext2D, s: Settings, images: Images) {
  const L = layout(s);
  ctx.save();
  ctx.clearRect(0, 0, S, S);
  ctx.imageSmoothingQuality = 'high';

  drawPhoto(ctx, s, images.photo);

  ctx.fillStyle = s.color;
  ctx.fillRect(0, L.bandY, S, L.bandH);
  ctx.beginPath();
  // Extends past the bottom edge so only the top corners are visible.
  ctx.roundRect(L.tab.x, L.tab.y, L.tab.w, S - L.tab.y + L.tab.radius * 2, [L.tab.radius, L.tab.radius, 0, 0]);
  ctx.fill();

  const { book } = L;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#000';
  ctx.fillRect(book.x, book.y, book.w, book.h);
  ctx.restore();

  if (images.cover) {
    drawCoverFit(ctx, images.cover, book.x, book.y, book.w, book.h);
  } else {
    drawPlaceholderCover(ctx, book);
  }

  drawText(ctx, s, L);
  ctx.restore();
}

function drawPhoto(ctx: CanvasRenderingContext2D, s: Settings, photo: Picture | null) {
  const { w, h } = photoSize(s, photo);
  const x = S / 2 + s.offsetX * S - w / 2;
  const y = S / 2 + s.offsetY * S - h / 2;

  if (photo) {
    ctx.drawImage(photo.source, x, y, w, h);
    return;
  }

  ctx.fillStyle = '#d5dae1';
  ctx.fillRect(0, 0, S, S);
  const k = w / S;
  const cx = x + w / 2;
  ctx.fillStyle = '#98a2ae';
  ctx.beginPath();
  ctx.arc(cx, y + 0.36 * h, 0.15 * S * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, y + 0.88 * h, 0.32 * S * k, 0.3 * S * k, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawCoverFit(ctx: CanvasRenderingContext2D, pic: Picture, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / pic.width, h / pic.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(pic.source, (pic.width - sw) / 2, (pic.height - sh) / 2, sw, sh, x, y, w, h);
}

function drawPlaceholderCover(ctx: CanvasRenderingContext2D, book: { x: number; y: number; w: number; h: number }) {
  ctx.fillStyle = '#f3efe6';
  ctx.fillRect(book.x, book.y, book.w, book.h);
  const inset = book.w * 0.06;
  ctx.strokeStyle = '#c9c2b2';
  ctx.lineWidth = Math.max(2, book.w * 0.012);
  ctx.strokeRect(book.x + inset, book.y + inset, book.w - inset * 2, book.h - inset * 2);
  ctx.fillStyle = '#8a8170';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(book.w * 0.13)}px ${FONT_STACK}`;
  ctx.fillText('Book cover', book.x + book.w / 2, book.y + book.h / 2);
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, maxSize: number, maxWidth: number) {
  let size = Math.floor(maxSize);
  for (;;) {
    ctx.font = `${weight} ${size}px ${FONT_STACK}`;
    if (size <= MIN_FONT_SIZE || ctx.measureText(text).width <= maxWidth) return size;
    size -= 2;
  }
}

function drawText(ctx: CanvasRenderingContext2D, s: Settings, L: ReturnType<typeof layout>) {
  const label = s.text.trim();
  const title = s.title.trim();
  if (!label && !title) return;

  const centreY = L.bandY + L.bandH / 2;
  const maxWidth = L.textRight - L.textLeft;
  ctx.fillStyle = resolvedTextColor(s);
  ctx.textBaseline = 'middle';
  ctx.textAlign = s.side === 'right' ? 'left' : 'right';
  const x = s.side === 'right' ? L.textLeft : L.textRight;

  if (label && title) {
    const labelSize = fitFont(ctx, label, 800, 0.07 * S, maxWidth);
    ctx.fillText(label, x, centreY - 0.42 * labelSize, maxWidth);
    const titleSize = fitFont(ctx, title, 600, 0.045 * S, maxWidth);
    ctx.globalAlpha = 0.9;
    ctx.fillText(title, x, centreY + 0.75 * titleSize, maxWidth);
    ctx.globalAlpha = 1;
    return;
  }

  const only = label || title;
  fitFont(ctx, only, 800, 0.085 * S, maxWidth);
  ctx.fillText(only, x, centreY, maxWidth);
}
