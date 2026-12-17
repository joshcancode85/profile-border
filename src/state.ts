export type Side = 'left' | 'right';

export interface Settings {
  text: string;
  title: string;
  color: string;
  /** 'auto' or a hex colour */
  textColor: string;
  side: Side;
  /** Book width as a percentage of the canvas size */
  bookSize: number;
  zoom: number;
  /** Photo centre offset from the canvas centre, as fractions of the canvas size */
  offsetX: number;
  offsetY: number;
}

export const TEXT_MAX = 30;
export const TITLE_MAX = 40;
export const BOOK_SIZE_MIN = 16;
export const BOOK_SIZE_MAX = 32;
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 3;

export const DARK_TEXT = '#111418';
export const LIGHT_TEXT = '#ffffff';

export const PRESETS = [
  { name: 'Red', hex: '#e6261f' },
  { name: 'Blue', hex: '#0a5cff' },
  { name: 'Amber', hex: '#ffb400' },
  { name: 'Green', hex: '#00a05a' },
  { name: 'Black', hex: '#111418' },
  { name: 'White', hex: '#ffffff' },
] as const;

export const DEFAULTS: Settings = {
  text: 'Currently reading',
  title: '',
  color: PRESETS[0].hex,
  textColor: 'auto',
  side: 'right',
  bookSize: 24,
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
};

const HEX = /^#[0-9a-f]{6}$/i;

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Builds valid Settings from untrusted data (e.g. localStorage), falling back to defaults. */
export function sanitize(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown, fallback: string, max: number) =>
    typeof v === 'string' ? v.slice(0, max) : fallback;
  const num = (v: unknown, fallback: number, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? clamp(v, min, max) : fallback;

  return {
    text: str(r.text, DEFAULTS.text, TEXT_MAX),
    title: str(r.title, DEFAULTS.title, TITLE_MAX),
    color: typeof r.color === 'string' && HEX.test(r.color) ? r.color : DEFAULTS.color,
    textColor:
      r.textColor === 'auto' || (typeof r.textColor === 'string' && HEX.test(r.textColor))
        ? r.textColor
        : DEFAULTS.textColor,
    side: r.side === 'left' || r.side === 'right' ? r.side : DEFAULTS.side,
    bookSize: num(r.bookSize, DEFAULTS.bookSize, BOOK_SIZE_MIN, BOOK_SIZE_MAX),
    zoom: num(r.zoom, DEFAULTS.zoom, ZOOM_MIN, ZOOM_MAX),
    offsetX: num(r.offsetX, 0, -1, 1),
    offsetY: num(r.offsetY, 0, -1, 1),
  };
}

function relativeLuminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

export function autoTextColor(bandColor: string): string {
  return relativeLuminance(bandColor) > 0.5 ? DARK_TEXT : LIGHT_TEXT;
}

export function resolvedTextColor(s: Settings): string {
  return s.textColor === 'auto' ? autoTextColor(s.color) : s.textColor;
}
