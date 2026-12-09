# Web Dock

**Open `index.html` in a modern browser.** That is the complete application, with its CSS, JavaScript, icons, and default wallpaper embedded. No installation, server, extensions, or build tools are required to use it.

To deploy, upload just `index.html` to any static hosting service. The React source in `src/` is provided for maintenance; it is not a runtime dependency of the standalone file.

## Included

- macOS-style menu bar and Dock, or a Windows-style centered taskbar and window controls.
- Draggable, resizable windows; side/corner snapping; snap grid; Mission Control.
- Spotlight: Ctrl/Cmd+K or Alt+Space. Mission Control: F3 or Ctrl+Up. Terminal: Ctrl+Alt+T.
- A wallpaper studio with 14 presets, four live canvas modes, adaptive time-of-day colors, image/GIF upload, URL/video backgrounds, gradient builder, effects, and slideshow.
- A persistent virtual drive at `/Users/webdock`, shared by Finder, TextEdit, Paint, Music, and Terminal.
- A tabbed shell with history, completion, pipes, redirects, chaining, environment variables, aliases, scripts, a Nano-style editor, and browser networking tools.
- TextEdit tabs and Markdown preview; layered Paint and PNG export; scientific calculator; Music with an original demo track and a real Web Audio visualizer; Preview; Clock; Activity Monitor; Snake; Minesweeper.
- Persistent desktop clock, sticky note, to-do list, Pomodoro, and resource widgets.
- Launch entries for all 17 ArtCraft projects, configurable browser deployment URLs, and pop-out support.
- Google app shortcuts that open separate browser windows, plus a tabbed in-app browser with bookmarks and virtual HTML file support.

## Browser Boundaries

Web Dock is a browser desktop, not a host operating system or a real installation of Google Chrome. It cannot run native executables or change your device's actual Wi-Fi, Bluetooth, display brightness, or system volume. Those controls affect the Web Dock workspace.

Native Web Dock apps work offline. External websites, Google services, and ArtCraft builds require their hosts and an internet connection. Sign-in or embedding policies can require a separate window. Popup blockers may need permission.

The 17 ArtCraft launch entries do not embed the upstream WebAssembly binaries in this HTML. Common community-hosted app URLs are provided where verified. Newer projects with unverified hosted deployments open a setup screen with official project links and a configurable URL. FilmCraft officially lists native builds. Some WebAssembly builds need secure hosting, graphics support, or cross-origin isolation that a local file cannot provide.

`curl` and `fetch` obey CORS. `ping` measures HTTP request latency, not ICMP. Scripts support the documented virtual commands and shell syntax, not a full POSIX shell. `chmod` changes virtual permission metadata, not host permissions.

Battery, JS heap, network information, and device memory are available only when the browser exposes them. Activity Monitor labels per-window memory budgets as estimates and does not claim access to real per-process CPU usage.

Storage is per browser and origin. Local-file storage behavior and quotas vary, usually a few MB. Images are resized/compressed; animated GIFs are preserved. Small audio files persist; large audio files are explicitly session-only. Export a workspace backup in System Settings before clearing site data.

## Editing The Source

For developers only, after installing project dependencies:

```sh
node scripts/build-standalone.mjs
```

This temporarily restores the Vite source entry, builds the React application, verifies inlining, then writes the standalone result to both `index.html` and `dist/index.html`. It does not change the runtime requirements of the shipped HTML.
