# Currently Reading Frame

Add a "Currently reading" frame to your profile photo, ready to upload as your Slack (or Teams) avatar.

**Live app:** https://joshcancode85.github.io/profile-border/

Upload a photo and a picture of a book cover, adjust the framing, then download a 1024×1024 PNG or copy it to the clipboard. Everything happens in your browser: there's no backend, and your images never leave your device.

## Features

- Upload a photo and a book cover by file picker or drag-and-drop
- Drag to pan; zoom with the slider, mouse wheel, trackpad or pinch
- Edit the band text and an optional book title
- Choose the band colour, the text colour (automatic contrast by default), the book side and the book size
- Live Slack previews at message size (36px) and profile size (260px)
- Download as PNG or copy to the clipboard
- Remembers your settings, photo and cover in the browser, so changing books later only needs a new cover

## Running locally

You need Node.js 24. If you use [asdf](https://asdf-vm.com/), `.tool-versions` selects it for you.

```sh
npm install
npm run dev       # start the dev server with hot reload
npm run build     # type-check and build to dist/
npm run preview   # serve the production build locally
```

## Project structure

```
index.html          Page markup: canvas, controls, previews, export buttons
src/
  main.ts           Wires up controls, pan/zoom/pinch, drag-and-drop, previews, export, start-up
  render.ts         Draws the avatar onto the canvas: photo, band, tab, cover, text
  state.ts          Settings shape, defaults, colour presets, validation, text-colour contrast
  images.ts         Decodes uploads (EXIF-aware) and downscales them to 2048px
  storage.ts        Saves settings to localStorage and images to IndexedDB (best-effort)
  style.css         Layout, dark mode, controls
public/             Static files copied as-is (favicon)
CONTEXT.md          Glossary of the terms used for the parts of the frame
currently-reading-frame-spec.md   The original product spec
```

## Making changes

- **Frame design** (sizes, positions, fonts, shadow): edit `layout()` and `render()` in `src/render.ts`. Measurements are fractions of the 1024px canvas size `S`. The download uses the same render function as the on-screen canvas, so what you see is what you get.
- **Defaults and colour presets**: edit `DEFAULTS` and `PRESETS` in `src/state.ts`. If you add a new setting, add it to `Settings`, `DEFAULTS` and `sanitize()` too, so saved settings load safely.
- **Controls**: add the markup to `index.html`, then wire it up in `src/main.ts` by calling `update({ ... })`. That call re-renders, refreshes the previews and saves the settings.
- **Styling**: edit `src/style.css`. The current band colour is available as `--accent`, with a readable text colour for it as `--on-accent`.

Use the terms in `CONTEXT.md` (Photo, Cover, Band, Tab, Label, Title, and so on) when naming things, so the code and conversations stay consistent.

## Deployment

Every push to `main` builds the app and deploys it to GitHub Pages using `.github/workflows/deploy.yml`. You can also run the workflow by hand from the Actions tab. Vite builds with relative asset paths (`base: './'` in `vite.config.ts`), so the site works under any repo name.

## Privacy

The app makes no network requests after the page loads: the fonts are bundled, and images are processed on a canvas in your browser. Saved settings and images stay in your browser's local storage. Use the **Remove** buttons to delete saved images.
