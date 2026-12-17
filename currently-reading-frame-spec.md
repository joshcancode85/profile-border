# Currently Reading Frame — Web App Spec

## Summary

A small client-side web app that adds a "Currently reading" frame to a profile photo for Slack (or Teams, etc.). The user uploads a photo and a book cover image, adjusts the framing, and saves a 1024×1024 PNG to upload as their avatar.

The app runs entirely in the browser: no backend, no accounts, and images never leave the device. Searching for book covers through an API is a **stretch goal** (see the end of this spec). It is out of scope for v1.

## Goals

- At Slack's small avatar size (~36px next to messages) the frame should stand out, so people click through to the profile.
- At profile size (~250–300px) the book cover and the "Currently reading" label are clear and readable.
- Swapping in a new book takes under a minute.
- It works well on a phone and on desktop.

## Non-goals (v1)

- Searching for book covers or fetching them from any API.
- User accounts, cloud storage, sharing.
- Setting the Slack avatar automatically through the Slack API.
- Animated output, multiple frame styles or templates.

---

## Layout (the frame design)

The canvas is square, 1024×1024. All measurements below are fractions of the canvas size `S = 1024`, so the layout scales with it.

```
┌─────────────────────────────┐
│                             │
│          (photo)            │
│                     ┌─────┐ │  ← raised tab (band colour) around the book
│                     │┌───┐│ │
├─────────────────────┤│   ││ │
│ Currently reading   ││BOOK││ │  ← bottom band
│ Book title (opt.)   │└───┘│ │
└─────────────────────┴─────┴─┘
```

| Element | Spec |
|---|---|
| Photo | Fills the whole canvas, scaled to cover it ("object-fit: cover"), with user zoom (1×–3×) and pan |
| Outer margin `m` | `0.05 × S` |
| Bottom band | Full width, height `0.19 × S`, at the bottom edge, solid band colour |
| Book | Width `bookSize% × S` (default 24%, range 16–32%); height = width × 1.5 (2:3 portrait); bottom edge at `S − 0.8m`; inset `m` from its side edge |
| Raised tab | Band colour; a rectangle around the book with padding `0.022 × S`, running from just above the book's top down to the bottom edge; top corners rounded with radius `0.03 × S`; it merges seamlessly into the band |
| Book shadow | Soft drop shadow behind the cover (black ~40% opacity, blur ~12px, offset y +6px at 1024 scale) |
| Book cover image | Cover-fit into the book rectangle, cropped from the centre |
| Placeholder cover | When no cover is uploaded: off-white `#f3efe6` with an inset border `#c9c2b2` and the text "Book cover" in `#8a8170` |
| Placeholder photo | When no photo is uploaded: grey `#d5dae1` background with a simple head-and-shoulders silhouette in `#98a2ae` |
| Label | Default "Currently reading". Bold (Figtree 800). Vertically centred in the band. On the side opposite the book: left-aligned at `m` when the book is on the right, right-aligned at `S − m` when the book is on the left. Usable width is from the margin to `0.6m` short of the tab |
| Label size | Without a title: max `0.085 × S`. With a title: max `0.07 × S`. Shrink to fit the usable width |
| Title (optional) | Figtree 600, max `0.045 × S`, shrink to fit, ~90% opacity, on a second line under the label. When there's a title, place the label at `centreY − 0.42 × labelSize` and the title at `centreY + 0.75 × titleSize` |
| Text colour | Automatic: `#111418` when the band colour's relative luminance is > 0.5, otherwise `#ffffff`. The user can override it |
| Side | The book goes on the right (default) or left. Label alignment flips with it |

Slack rounds the corners of avatars, so nothing important should sit in the corners. The margins above take care of this.

### Band colour presets

| Name | Hex |
|---|---|
| Red (default) | `#e6261f` |
| Blue | `#0a5cff` |
| Amber | `#ffb400` |
| Green | `#00a05a` |
| Black | `#111418` |
| White | `#ffffff` |

Plus a custom colour picker.

---

## Features (v1)

### 1. Image inputs
- **Photo upload:** file input (`accept="image/*"`) plus drag-and-drop onto the canvas. Respect EXIF orientation, since phone photos are often rotated.
- **Cover upload:** a separate file input, also with drag-and-drop. Below it, a hint: "Save a cover image from your bookshop, library app or Goodreads and upload it here."
- Uploading a new photo resets the zoom and pan.
- Large images (e.g. 12MP phone photos) must stay responsive. Downscale to at most 2048px on the long edge after loading.

### 2. Editing
- **Pan:** drag the photo on the canvas with pointer events, so mouse and touch both work. Clamp so the photo always covers the canvas, with no empty edges.
- **Zoom:** slider from 1× to 3×, plus mouse wheel or trackpad, plus pinch-to-zoom on touch. Zoom around the centre (or around the pinch point, if easy).
- **Band text:** text input, default "Currently reading", max 30 characters.
- **Title:** optional text input, max 40 characters. Helper text: "Too small to read next to messages, but clear once someone opens your profile."
- **Band colour:** preset swatches plus a custom picker.
- **Text colour:** Auto (default), or override with white, black or custom.
- **Book side:** Left / Right segmented control.
- **Book size:** slider from 16% to 32%.
- **Reset:** button that sets everything back to the defaults (keeps the uploaded images).

### 3. Previews
- A live editing canvas showing the full frame, with rounded corners to match how Slack shows it.
- A **Slack mock** section:
  - A mock message row with the avatar at **36×36px** (border radius ~8px), a name and a sample message.
  - A mock profile card with the avatar at **~260px** (border radius ~12px).
- Debounce preview updates (~150ms) so dragging stays smooth.

### 4. Export
- **Download PNG:** 1024×1024 (Slack's maximum), named like `currently-reading-<slugified-title>.png`, or `currently-reading.png` when there's no title.
- **Copy image:** copies the PNG to the clipboard with `navigator.clipboard.write` and a `ClipboardItem`. Show a clear success or failure message, and if it fails, point the user to Download.
- **Instructions** next to the buttons: "In Slack: click your profile picture → Profile → Edit → Upload photo."

### 5. Persistence
- Save settings (text, title, colour, text colour, side, book size) in `localStorage` and restore them on load.
- Optional: also save the last photo and cover (downscaled, as data URLs in IndexedDB), so switching books later only needs a new cover. Wrap all storage in try/catch, and the app must work without it.

---

## Technical approach

- **Stack:** a static single-page app with no server. Suggested: Vite + TypeScript, with plain DOM or a light framework (Preact, Svelte or similar, whichever the agent prefers). There's no backend.
- **Rendering:** one `<canvas>` at 1024×1024 is the source of truth. A single `render(state, images)` function draws everything, in this order: photo → band and tab → book shadow → cover → text. Export uses the same function, so what you see is what you get.
- **Fonts:** Figtree 800 and 600, bundled locally (e.g. via `@fontsource/figtree`) so the app works offline. Wait for `document.fonts.load(...)` before the first render, and re-render once fonts are ready.
- **Rounded tab:** use `ctx.roundRect` with radii `[r, r, 0, 0]`, and extend the tab past the bottom edge so only the top corners show.
- **Text fitting:** use `ctx.measureText` and step the font size down by 2px until the text fits the usable width, with a minimum of 14px.
- **State:** one plain object `{ text, title, color, textColor, side, bookSize, zoom, offsetX, offsetY }`. Store offsets as fractions of the canvas size.
- **Hosting:** any static host (GitHub Pages, Netlify, Vercel, Cloudflare Pages).
- **PWA (nice to have):** a manifest and a service worker so it can be installed on a phone and used offline.

## UI and design

- Mobile-first, one column on phones. On wider screens, the canvas goes on the left and the controls on the right, with the Slack previews and export underneath.
- Clean and minimal: white background with a dark mode, and the band colour as the accent.
- Touch targets at least 44px, form inputs at least 16px (to avoid iOS zoom-on-focus), and visible focus states.
- Turn off non-essential motion when `prefers-reduced-motion` is set.
- Accessible: labelled controls, an `aria-label` on the canvas, and an `aria-live` region for copy/download messages.

## Acceptance criteria

1. With no uploads, the app shows the placeholder photo and placeholder cover with the default red band and the "Currently reading" label.
2. After uploading a portrait phone photo, it shows the right way up and fills the canvas, and I can drag and zoom it on desktop and phone.
3. After uploading a cover, it appears in the raised tab with a soft shadow, cropped to 2:3 without stretching.
4. Switching the side moves the book and tab to the other side and flips the label's alignment.
5. A long title shrinks to fit and never overlaps the tab.
6. A light band colour (e.g. amber or white) switches the text to dark automatically.
7. The 36px and 260px previews update within ~200ms of any change.
8. Download gives a 1024×1024 PNG that matches the canvas exactly.
9. After a page reload, my settings are restored.
10. Nothing is sent over the network after the page has loaded (check in DevTools).

## Suggested build order

1. Scaffold the project; build a canvas render function with placeholders and hard-coded defaults.
2. Add photo and cover uploads (including EXIF orientation and downscaling).
3. Add controls for text, title, colour, side and book size, with live re-render.
4. Add pan, zoom and pinch.
5. Add the Slack preview section.
6. Add Download and Copy.
7. Add persistence.
8. Polish: responsive layout, dark mode, accessibility, PWA.

---

## Stretch goal: book cover search

Let the user type a title (and optionally an author), see a grid of matching covers, and tap one to use it. Upload stays available as a fallback.

### APIs

- **Open Library** (primary; free, no key):
  - Search: `GET https://openlibrary.org/search.json?title=<title>&author=<author>&limit=12&fields=title,author_name,first_publish_year,cover_i`
  - Cover: `https://covers.openlibrary.org/b/id/<cover_i>-L.jpg`. Sizes are S, M and L; use L for the frame and M for the results grid.
  - Look covers up by cover ID, not ISBN: ISBN lookups are rate-limited to 100 per IP every 5 minutes. Don't crawl. Send a descriptive `User-Agent`, and add a small "Covers from Open Library" credit link.
- **Google Books** (fallback when Open Library has no cover; better coverage for recent and UK editions):
  - `GET https://www.googleapis.com/books/v1/volumes?q=intitle:<title>+inauthor:<author>&maxResults=12&printType=books`
  - Use `volumeInfo.imageLinks`: prefer `extraLarge`, then `large`, then `medium`, then `thumbnail`. Switch to `https`, and remove `&edge=curl`. Thumbnails are small and will look soft at frame size, so warn the user when the image is under ~300px wide.

### Why this needs a small backend

Drawing a remote image onto the canvas "taints" it unless the image server sends CORS headers, and once the canvas is tainted, `toBlob` and `toDataURL` fail, so export breaks. Open Library doesn't document CORS support. The reliable fix is a tiny proxy:

- `GET /api/search?title=&author=` calls Open Library, falls back to Google Books, and returns `[{ source, title, author, year, coverUrl }]`, normalised.
- `GET /api/cover?url=` fetches the image server-side and returns it with `Access-Control-Allow-Origin: *`. **Only allow** the `covers.openlibrary.org`, `archive.org` and `books.google.com` / `googleapis.com` hosts, so it can't be used as an open proxy. Cache responses (e.g. 1 day).

This can be a single serverless function (Cloudflare Workers, Vercel or Netlify Functions) or a tiny Rails/Sinatra app. Load images through the proxy with `img.crossOrigin = "anonymous"`.

### UX

- A "Find cover" search box above the upload button. Debounce typing (~400ms), or search on Enter.
- Results as a grid of cover thumbnails showing title, author and year. Show several, because editions differ.
- Tapping a result loads its L-size cover through the proxy and fills the Title field if it's empty. Remove any subtitle, i.e. anything after a colon.
- Loading, empty and error states, each with an obvious "Upload a cover instead" link.

### Stretch acceptance criteria

1. Searching "Piranesi" shows at least one recognisable cover within ~2 seconds.
2. After picking a searched cover, Download still works (proving the canvas isn't tainted).
3. When the proxy is down or there are no results, the app falls back to upload with a clear message.
4. The proxy rejects any image URL outside the allowed hosts.
