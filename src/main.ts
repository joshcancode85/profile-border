import '@fontsource/figtree/600.css';
import '@fontsource/figtree/800.css';
import './style.css';

import { importImage, restoreImage } from './images';
import { S, clampOffsets, layout, render, type Images } from './render';
import {
  DEFAULTS,
  PRESETS,
  ZOOM_MAX,
  ZOOM_MIN,
  autoTextColor,
  clamp,
  resolvedTextColor,
  type Settings,
  type Side,
} from './state';
import * as storage from './storage';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = byId<HTMLCanvasElement>('canvas');
const ctx = canvas.getContext('2d')!;
const canvasWrap = byId<HTMLDivElement>('canvas-wrap');
const zoomInput = byId<HTMLInputElement>('zoom');
const zoomValue = byId<HTMLOutputElement>('zoom-value');
const textInput = byId<HTMLInputElement>('text');
const titleInput = byId<HTMLInputElement>('title');
const swatches = byId<HTMLDivElement>('band-swatches');
const textColourCustom = byId<HTMLInputElement>('text-colour-custom');
const bookSizeInput = byId<HTMLInputElement>('book-size');
const bookSizeValue = byId<HTMLOutputElement>('book-size-value');
const statusEl = byId<HTMLParagraphElement>('status');
const previews = [...document.querySelectorAll<HTMLCanvasElement>('canvas.avatar')];

let state: Settings = storage.loadSettings();
const images: Images = { photo: null, cover: null };

// ---------- Rendering ----------

let frameRequest = 0;
let previewTimer = 0;

function draw() {
  cancelAnimationFrame(frameRequest);
  frameRequest = 0;
  render(ctx, state, images);
  const words = [state.text.trim(), state.title.trim()].filter(Boolean).join(': ');
  canvas.setAttribute('aria-label', `Avatar preview${words ? `: ${words}` : ''}`);
  clearTimeout(previewTimer);
  previewTimer = window.setTimeout(drawPreviews, 150);
}

function scheduleDraw() {
  frameRequest ||= requestAnimationFrame(draw);
}

/** Halves the image repeatedly before the final resize, which avoids aliasing at 36px. */
function drawPreviews() {
  const dpr = window.devicePixelRatio || 1;
  for (const preview of previews) {
    const size = Math.round(Number(preview.dataset.size) * dpr);
    let source: HTMLCanvasElement = canvas;
    while (source.width / 2 >= size * 1.5) {
      const half = document.createElement('canvas');
      half.width = half.height = Math.round(source.width / 2);
      const hctx = half.getContext('2d')!;
      hctx.imageSmoothingQuality = 'high';
      hctx.drawImage(source, 0, 0, half.width, half.height);
      source = half;
    }
    preview.width = preview.height = size;
    const pctx = preview.getContext('2d')!;
    pctx.imageSmoothingQuality = 'high';
    pctx.drawImage(source, 0, 0, size, size);
  }
}

// ---------- State ----------

let saveTimer = 0;

function update(patch: Partial<Settings>) {
  state = { ...state, ...patch };
  state = { ...state, ...clampOffsets(state, images.photo) };
  syncControls();
  scheduleDraw();
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => storage.saveSettings(state), 300);
}

function syncControls() {
  if (document.activeElement !== textInput) textInput.value = state.text;
  if (document.activeElement !== titleInput) titleInput.value = state.title;

  zoomInput.value = String(state.zoom);
  zoomValue.textContent = `${state.zoom.toFixed(1)}×`;
  bookSizeInput.value = String(state.bookSize);
  bookSizeValue.textContent = `${state.bookSize}%`;

  const color = state.color.toLowerCase();
  let presetMatched = false;
  for (const radio of swatches.querySelectorAll<HTMLInputElement>('input[type=radio]')) {
    radio.checked = radio.value === color;
    presetMatched ||= radio.checked;
  }
  const bandCustom = byId<HTMLInputElement>('band-custom');
  bandCustom.value = color;
  bandCustom.parentElement!.classList.toggle('selected', !presetMatched);

  let textMatched = false;
  for (const radio of document.querySelectorAll<HTMLInputElement>('input[name=text-colour]')) {
    radio.checked = radio.value === state.textColor.toLowerCase();
    textMatched ||= radio.checked;
  }
  textColourCustom.value = resolvedTextColor(state);
  textColourCustom.parentElement!.classList.toggle('selected', !textMatched);

  for (const radio of document.querySelectorAll<HTMLInputElement>('input[name=side]')) {
    radio.checked = radio.value === state.side;
  }

  const root = document.documentElement.style;
  root.setProperty('--accent', state.color);
  root.setProperty('--on-accent', autoTextColor(state.color));
}

// ---------- Controls ----------

for (const preset of PRESETS) {
  const label = document.createElement('label');
  label.className = 'swatch';
  label.title = preset.name;
  label.style.setProperty('--swatch', preset.hex);
  label.innerHTML = `<input type="radio" name="band" value="${preset.hex}" /><span class="visually-hidden">${preset.name}</span>`;
  swatches.append(label);
}
const customSwatch = document.createElement('label');
customSwatch.className = 'swatch custom';
customSwatch.title = 'Custom colour';
customSwatch.innerHTML = '<input type="color" id="band-custom" aria-label="Custom band colour" />';
swatches.append(customSwatch);

swatches.addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement;
  if (input.type === 'radio') update({ color: input.value });
});
byId<HTMLInputElement>('band-custom').addEventListener('input', (e) => {
  update({ color: (e.target as HTMLInputElement).value });
});

for (const radio of document.querySelectorAll<HTMLInputElement>('input[name=text-colour]')) {
  radio.addEventListener('change', () => update({ textColor: radio.value }));
}
textColourCustom.addEventListener('input', () => update({ textColor: textColourCustom.value }));

for (const radio of document.querySelectorAll<HTMLInputElement>('input[name=side]')) {
  radio.addEventListener('change', () => update({ side: radio.value as Side }));
}

textInput.addEventListener('input', () => update({ text: textInput.value }));
titleInput.addEventListener('input', () => update({ title: titleInput.value }));
bookSizeInput.addEventListener('input', () => update({ bookSize: Number(bookSizeInput.value) }));
zoomInput.addEventListener('input', () => zoomAt(Number(zoomInput.value)));

byId('reset').addEventListener('click', () => {
  textInput.value = DEFAULTS.text;
  titleInput.value = DEFAULTS.title;
  update({ ...DEFAULTS });
  announce('Settings reset.');
});

// ---------- Pan and zoom ----------

/** Zooms keeping the point (fx, fy) fixed; fx/fy are fractions of the canvas size from its centre. */
function zoomPatch(zoom: number, fx = 0, fy = 0, from: Settings = state): Partial<Settings> {
  const z = clamp(zoom, ZOOM_MIN, ZOOM_MAX);
  const k = z / from.zoom;
  return {
    zoom: z,
    offsetX: fx - (fx - from.offsetX) * k,
    offsetY: fy - (fy - from.offsetY) * k,
  };
}

function zoomAt(zoom: number, fx = 0, fy = 0) {
  update(zoomPatch(zoom, fx, fy));
}

function focalPoint(clientX: number, clientY: number): [number, number] {
  const rect = canvas.getBoundingClientRect();
  return [(clientX - rect.left) / rect.width - 0.5, (clientY - rect.top) / rect.height - 0.5];
}

const pointers = new Map<number, { x: number; y: number }>();

function pinchInfo() {
  const [a, b] = [...pointers.values()];
  return { midX: (a.x + b.x) / 2, midY: (a.y + b.y) / 2, dist: Math.hypot(a.x - b.x, a.y - b.y) };
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  canvas.classList.add('dragging');
});

canvas.addEventListener('pointermove', (e) => {
  const prev = pointers.get(e.pointerId);
  if (!prev) return;
  const width = canvas.getBoundingClientRect().width;

  if (pointers.size === 1) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    update({
      offsetX: state.offsetX + (e.clientX - prev.x) / width,
      offsetY: state.offsetY + (e.clientY - prev.y) / width,
    });
    return;
  }

  if (pointers.size === 2) {
    const before = pinchInfo();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = pinchInfo();
    if (!before.dist) return;
    const panned = {
      ...state,
      offsetX: state.offsetX + (after.midX - before.midX) / width,
      offsetY: state.offsetY + (after.midY - before.midY) / width,
    };
    const [fx, fy] = focalPoint(after.midX, after.midY);
    update({ ...panned, ...zoomPatch(state.zoom * (after.dist / before.dist), fx, fy, panned) });
  }
});

function endPointer(e: PointerEvent) {
  pointers.delete(e.pointerId);
  if (!pointers.size) canvas.classList.remove('dragging');
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    // Trackpad pinch arrives as a wheel event with ctrlKey and much smaller deltas.
    const sensitivity = e.ctrlKey ? 0.01 : 0.0015;
    const [fx, fy] = focalPoint(e.clientX, e.clientY);
    zoomAt(state.zoom * Math.exp(-e.deltaY * sensitivity), fx, fy);
  },
  { passive: false },
);

canvas.addEventListener('keydown', (e) => {
  const step = e.shiftKey ? 0.05 : 0.01;
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  };
  if (moves[e.key]) {
    const [dx, dy] = moves[e.key];
    update({ offsetX: state.offsetX + dx, offsetY: state.offsetY + dy });
  } else if (e.key === '+' || e.key === '=') {
    zoomAt(state.zoom + 0.1);
  } else if (e.key === '-' || e.key === '_') {
    zoomAt(state.zoom - 0.1);
  } else {
    return;
  }
  e.preventDefault();
});

// ---------- Images ----------

const removeButtons = { photo: byId<HTMLButtonElement>('photo-remove'), cover: byId<HTMLButtonElement>('cover-remove') };

async function setImage(key: storage.ImageKey, file: Blob) {
  try {
    const { picture, blob } = await importImage(file);
    images[key] = picture;
    removeButtons[key].hidden = false;
    if (key === 'photo') update({ zoom: 1, offsetX: 0, offsetY: 0 });
    else scheduleDraw();
    announce(key === 'photo' ? 'Photo added.' : 'Book cover added.');
    void storage.saveImage(key, blob);
  } catch {
    announce('Couldn’t read that image. Try a JPEG or PNG.');
  }
}

function removeImage(key: storage.ImageKey) {
  images[key] = null;
  removeButtons[key].hidden = true;
  if (key === 'photo') update({ zoom: 1, offsetX: 0, offsetY: 0 });
  else scheduleDraw();
  announce(key === 'photo' ? 'Photo removed.' : 'Book cover removed.');
  void storage.saveImage(key, null);
}

for (const key of ['photo', 'cover'] as const) {
  const input = byId<HTMLInputElement>(`${key}-input`);
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (file) void setImage(key, file);
    input.value = '';
  });
  removeButtons[key].addEventListener('click', () => removeImage(key));
  addDropTarget(byId(`${key}-drop`), () => key);
}

/** Dropping onto the book sets the cover; anywhere else on the canvas sets the photo. */
addDropTarget(canvasWrap, (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * S;
  const y = ((e.clientY - rect.top) / rect.height) * S;
  const { tab } = layout(state);
  return x >= tab.x && x <= tab.x + tab.w && y >= tab.y ? 'cover' : 'photo';
});

function addDropTarget(el: HTMLElement, target: (e: DragEvent) => storage.ImageKey) {
  let depth = 0;
  el.addEventListener('dragenter', (e) => {
    e.preventDefault();
    depth++;
    el.classList.add('drag-over');
  });
  el.addEventListener('dragover', (e) => e.preventDefault());
  el.addEventListener('dragleave', () => {
    if (--depth <= 0) {
      depth = 0;
      el.classList.remove('drag-over');
    }
  });
  el.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    depth = 0;
    el.classList.remove('drag-over');
    const file = e.dataTransfer?.files[0];
    if (file) void setImage(target(e), file);
  });
}

// Stop the browser opening a file that misses a drop target.
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => e.preventDefault());

// ---------- Export ----------

function announce(message: string) {
  statusEl.textContent = '';
  requestAnimationFrame(() => (statusEl.textContent = message));
}

function exportBlob(): Promise<Blob> {
  draw();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Export failed'))), 'image/png'),
  );
}

function fileName() {
  const slug = state.title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug ? `currently-reading-${slug}.png` : 'currently-reading.png';
}

byId('download').addEventListener('click', async () => {
  try {
    const url = URL.createObjectURL(await exportBlob());
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName();
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    announce(`Downloaded ${a.download}.`);
  } catch {
    announce('Sorry, the download failed.');
  }
});

byId('copy').addEventListener('click', async () => {
  try {
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('Unsupported');
    // Pass the promise straight to ClipboardItem so Safari keeps the user gesture.
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': exportBlob() })]);
    announce('Image copied. Paste it wherever you need it.');
  } catch {
    announce('Couldn’t copy the image in this browser. Use Download PNG instead.');
  }
});

// ---------- Start up ----------

async function restoreImages() {
  await Promise.all(
    (['photo', 'cover'] as const).map(async (key) => {
      const blob = await storage.loadImage(key);
      if (!blob) return;
      try {
        const picture = await restoreImage(blob);
        if (images[key]) return;
        images[key] = picture;
        removeButtons[key].hidden = false;
      } catch {
        void storage.saveImage(key, null);
      }
    }),
  );
}

async function start() {
  syncControls();
  const fontsReady = Promise.all([
    document.fonts.load(`800 64px Figtree`),
    document.fonts.load(`600 64px Figtree`),
  ]).catch(() => undefined);
  const timeout = new Promise((resolve) => setTimeout(resolve, 2000));

  const restored = restoreImages();
  await Promise.race([fontsReady, timeout]);
  draw();
  void document.fonts.ready.then(draw);

  await restored;
  // Re-clamp in case the stored pan no longer fits the restored photo.
  state = { ...state, ...clampOffsets(state, images.photo) };
  draw();
}

void start();
