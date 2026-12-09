# Web Dock

A desktop that opens from one HTML file — Finder, Terminal, Paint, wallpapers, and a virtual drive in the browser tab.

## Try it

- **Desktop app:** open [`create-browser-operating-system (1)/index.html`](./create-browser-operating-system%20(1)/index.html) in a modern browser.
- **Project site:** open [`docs/index.html`](./docs/index.html) for the landing page and [notes on AI slop](./docs/ai-slop.html).

No install or server is required for the desktop. To host it, upload that standalone `index.html`.

## Design rules

Brand decisions (palette, type, what to avoid) live in [`AGENTS.md`](./AGENTS.md). Read them before changing UI or docs so the next edit does not drift back to purple defaults.

## Develop

```sh
cd "create-browser-operating-system (1)"
npm install
node scripts/build-standalone.mjs
```

That rebuilds the dependency-free `index.html` from the React source in `src/`.
