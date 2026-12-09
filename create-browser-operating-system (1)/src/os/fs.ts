import { createStore, useSelector } from "./createStore";
import { APP_LIST } from "./appMeta";
import { CRAFT_APPS, GOOGLE_APPS } from "./catalog";

export type FSFile = {
  type: "file";
  content: string;
  mode?: string;
  created: number;
  modified: number;
};
export type FSDir = {
  type: "dir";
  children: Record<string, FSNode>;
  mode?: string;
  created: number;
  modified: number;
};
export type FSNode = FSFile | FSDir;

const KEY = "webdock.fs.v2";
export const HOME = "/Users/webdock";
export const STORAGE_LIMIT = 5 * 1024 * 1024;

/* ---------- path helpers ---------- */
export function normalize(p: string, cwd = "/"): string {
  if (p === "~" || p.startsWith("~/")) p = HOME + p.slice(1);
  if (!p.startsWith("/")) p = cwd + "/" + p;
  const out: string[] = [];
  for (const seg of p.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") out.pop();
    else out.push(seg);
  }
  return "/" + out.join("/");
}
export const basename = (p: string) =>
  p.split("/").filter(Boolean).pop() ?? "/";
export const dirname = (p: string) => {
  const parts = p.split("/").filter(Boolean);
  parts.pop();
  return "/" + parts.join("/");
};
export const extname = (p: string) => {
  const b = basename(p);
  const i = b.lastIndexOf(".");
  return i > 0 ? b.slice(i + 1).toLowerCase() : "";
};
export const join = (a: string, b: string) => normalize(b, a);

/* ---------- default content ---------- */
const now = () => Date.now();
const dir = (children: Record<string, FSNode> = {}): FSDir => ({
  type: "dir",
  children,
  created: now(),
  modified: now(),
});
const file = (content: string): FSFile => ({
  type: "file",
  content,
  created: now(),
  modified: now(),
});

const WELCOME = `# Welcome to Web Dock

Your desktop, anywhere. Everything here runs in one HTML file.

## Make yourself at home
- Open Launchpad in the Dock to explore native, ArtCraft, and Google apps.
- Press **Ctrl+K** or **Cmd+K** for Spotlight. Use **Alt+Space** as an alternative.
- Press **F3** or **Ctrl+Up** for Mission Control.
- Right-click the desktop to change the wallpaper or add widgets.
- Switch between macOS and Windows layouts in Control Center.

## A real little command line
Open Terminal and type help. Try these commands:

\`\`\`sh
ls -la
mkdir -p Projects/demo
echo "Hello, Web Dock" > Projects/demo/note.txt
cat Projects/demo/note.txt | wc
nano Documents/notes.txt
wallpaper live aurora
\`\`\`

The shell supports pipes, redirects, aliases, variables, scripts, history, and tabs.
Nano uses Ctrl+O to save and Ctrl+X to exit. It is a browser shell, not a host OS shell.

## Your files stay yours
Files, settings, notes, widgets, shell history, and bookmarks are saved in this browser.
Storage quotas vary (usually a few MB). Clearing site data removes your workspace.
Export a backup from System Settings before clearing storage.

## A few browser realities
ArtCraft apps need their online host or your own deployment. Web Dock does not bundle
17 WebAssembly binaries. Google apps open separately to support sign-in securely.
Some sites block embedding. Network commands are subject to CORS. Battery and memory
telemetry are shown only when your browser exposes them.
`;

const SAMPLE_HTML = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>Hello from Web Dock</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 0; min-height: 100vh; display: grid; place-items: center;
         background: linear-gradient(135deg, #0ea5e9, #6366f1 60%, #a855f7); color: white; text-align: center; }
  .card { background: rgba(255,255,255,.14); backdrop-filter: blur(12px); padding: 40px 56px; border-radius: 24px;
          box-shadow: 0 20px 60px rgba(0,0,0,.25); }
  h1 { margin: 0 0 8px; font-size: 40px; }
  button { margin-top: 16px; padding: 10px 20px; border: 0; border-radius: 999px; font-size: 15px; cursor: pointer; }
</style>
</head>
<body>
  <div class="card">
    <h1>Hello, Web Dock!</h1>
    <p>This page is an HTML file stored in the virtual file system.</p>
    <button onclick="this.textContent = 'Clicked ' + (++window.n || (window.n = 1)) + ' times'">Click me</button>
  </div>
</body>
</html>
`;

const SUNRISE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e1b4b"/><stop offset=".45" stop-color="#be185d"/><stop offset=".75" stop-color="#f97316"/><stop offset="1" stop-color="#fde68a"/></linearGradient><radialGradient id="g"><stop offset="0" stop-color="#fff7ed"/><stop offset=".4" stop-color="#fdba74" stop-opacity=".6"/><stop offset="1" stop-color="#fb923c" stop-opacity="0"/></radialGradient></defs><rect width="1600" height="900" fill="url(#s)"/><circle cx="800" cy="600" r="380" fill="url(#g)"/><circle cx="800" cy="600" r="120" fill="#fff7ed"/><path d="M0 720 L220 560 L380 680 L620 470 L840 700 L1060 540 L1280 690 L1600 520 V900 H0Z" fill="#3b0764" opacity=".85"/><path d="M0 800 L260 680 L480 790 L760 640 L1000 790 L1260 660 L1600 780 V900 H0Z" fill="#1e1b4b"/></svg>`;

const MOUNTAINS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f172a"/><stop offset="1" stop-color="#38bdf8"/></linearGradient></defs><rect width="1600" height="900" fill="url(#a)"/><g fill="#fff" opacity=".8"><circle cx="200" cy="120" r="2"/><circle cx="420" cy="80" r="1.5"/><circle cx="640" cy="180" r="2"/><circle cx="900" cy="100" r="2.5"/><circle cx="1180" cy="160" r="1.5"/><circle cx="1400" cy="90" r="2"/><circle cx="1500" cy="230" r="1.5"/></g><circle cx="1250" cy="220" r="70" fill="#e0f2fe"/><path d="M0 640 L300 340 L520 560 L760 260 L1040 600 L1260 420 L1600 700 V900 H0Z" fill="#334155"/><path d="M760 260 L690 340 L740 330 L770 370 L810 330 L850 345Z" fill="#f8fafc"/><path d="M0 760 L240 600 L480 740 L800 560 L1100 760 L1360 620 L1600 760 V900 H0Z" fill="#0f172a"/></svg>`;

const GRID = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900"><defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#022c22"/><stop offset="1" stop-color="#064e3b"/></linearGradient><pattern id="p" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0V60" fill="none" stroke="#34d399" stroke-opacity=".25"/></pattern></defs><rect width="1600" height="900" fill="url(#b)"/><rect width="1600" height="900" fill="url(#p)"/><g fill="none" stroke="#6ee7b7" stroke-width="3"><circle cx="800" cy="450" r="120"/><circle cx="800" cy="450" r="220" stroke-opacity=".6"/><circle cx="800" cy="450" r="320" stroke-opacity=".3"/></g><circle cx="800" cy="450" r="26" fill="#a7f3d0"/></svg>`;

function defaults(): FSDir {
  const app = (id: string) => file(`app:${id}`);
  return dir({
    Users: dir({
      webdock: dir({
        ".zshrc": file(
          "# Web Dock shell configuration\nexport EDITOR=nano\nalias ll='ls -la'\n",
        ),
        ".env": file("PROJECT=webdock\n"),
        ".Trash": dir(),
        Applications: dir({
          ...Object.fromEntries(
            APP_LIST.filter((a) => !a.hidden).map((a) => [
              `${a.name}.app`,
              app(a.id),
            ]),
          ),
          ArtCraft: dir(
            Object.fromEntries(
              CRAFT_APPS.map((a) => [`${a.name}.app`, file(`craft:${a.id}`)]),
            ),
          ),
          "Google Apps": dir(
            Object.fromEntries(
              GOOGLE_APPS.map((a) => [`${a.name}.app`, file(`google:${a.id}`)]),
            ),
          ),
        }),
        Desktop: dir({
          Projects: dir({ "Read me.md": file(WELCOME) }),
          "Getting started.md": file(WELCOME),
        }),
        Documents: dir({
          "Welcome to Web Dock.md": file(WELCOME),
          "hello.sh": file(
            "#!/bin/sh\necho Hello from Web Dock\npwd\nls -la\n",
          ),
          "notes.txt": file(
            "Web Dock notes\n============\n\n- Everything here is saved to your browser.\n- Try editing this file and pressing Ctrl+S.\n",
          ),
          "todo.txt": file(
            "[x] Boot Web Dock\n[x] Explore the desktop\n[ ] Write something in Notepad\n[ ] Draw a masterpiece in Paint\n[ ] Beat my Snake high score\n",
          ),
          "hello.js": file(
            '// Try: cat hello.js   (in the Terminal)\nconst greet = (name) => `Hello, ${name}!`;\nconsole.log(greet("Web Dock"));\n',
          ),
          "app.tsx": file(
            'import React from "react";\n\nexport function App() {\n  return <h1>Hello from Web Dock!</h1>;\n}\n',
          ),
          "config.yaml": file(
            "# Web Dock YAML config\nproject: webdock\ndesktop_mode: mac\nwallpaper: sonoma\n",
          ),
          "data.csv": file(
            "id,app,status\n1,Terminal,running\n2,Paint,running\n3,Clock,running\n",
          ),
          "sample.pdf": file(
            "%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /Contents 4 0 R /Resources 5 0 R >> endobj\n4 0 obj << /Length 54 >> stream\nBT /F1 24 Tf 60 720 Td (Hello from Web Dock PDF) Tj ET\nendstream endobj\n5 0 obj << /Font << /F1 6 0 R >> >> endobj\n6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n",
          ),
          "Project Plan.docx": file(
            "<?xml version='1.0' encoding='UTF-8' standalone='yes'?><w:document xmlns:w='http://schemas.openxmlformats.org/wordprocessingml/2006/main'><w:body><w:p><w:r><w:t>Project Plan</w:t></w:r></w:p><w:p><w:r><w:t>Open with ArtCraft WordCraft or TextEdit.</w:t></w:r></w:p></w:body></w:document>",
          ),
          "Budget.xlsx": file(
            "PK\\x03\\x04\\x14\\x00\\x00\\x00\\x00\\x00x\\x00A\\x00B\\x00\\x00\\x00\\x03\\x00\\x00\\x00[\\x00\\x00\\x00xl/worksheets/sheet1.xml<worksheet xmlns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'><sheetData><row><c r='A1' t='inlineStr'><is><t>Revenue</t></is></c></row></sheetData></worksheet>",
          ),
          "Deck Outline.pptx": file(
            "PK\\x03\\x04\\x14\\x00\\x00\\x00\\x00\\x00x\\x00A\\x00B\\x00\\x00\\x00\\x03\\x00\\x00\\x00[\\x00\\x00\\x00ppt/presentation.xml<p:presentation xmlns:a='http://schemas.openxmlformats.org/drawingml/2006/main'/><p:sldMasterIdLst><p:sldMasterId id='2147483648' r:id='rId1'/></p:sldMasterIdLst>",
          ),
          "project.zip": file(
            "PK\\x03\\x04\\x14\\x00\\x00\\x00\\x00\\x00x\\x00A\\x00B\\x00\\x00\\x00\\x03\\x00\\x00\\x00[\\x00\\x00\\x00hello.txt\\x00\\x08\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x00",
          ),
          "meeting_recording.wav": file(
            "RIFF$\\x00\\x00\\x00WAVEfmt \\x10\\x00\\x00\\x00\\x01\\x00\\x01\\x00D\\xac\\x00\\x00\\x88\\xac\\x00\\x00\\x02\\x00\\x10\\x00data\\x00\\x00\\x00\\x00",
          ),
          "sample.html": file(SAMPLE_HTML),
        }),
        Pictures: dir({
          "sunrise.svg": file(SUNRISE),
          "mountains.svg": file(MOUNTAINS),
          "grid.svg": file(GRID),
        }),
        Music: dir({
          "demo_track.wav": file(
            "RIFF$\\x00\\x00\\x00WAVEfmt \\x10\\x00\\x00\\x00\\x01\\x00\\x01\\x00D\\xac\\x00\\x00\\x88\\xac\\x00\\x00\\x02\\x00\\x10\\x00data\\x00\\x00\\x00\\x00",
          ),
        }),
        Downloads: dir({
          "readme.txt": file("Files you download will appear here.\n"),
        }),
        Videos: dir({
          "intro.mp4": file(
            "data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc29tYXZpbmwAAAAOc21kZAAAAJptU0dQ",
          ),
          "clip.webm": file(
            "data:video/webm;base64,GkXfowAAAAAAEAIQABgACAAkAWEAAAAD9gAF4gQAAAAAAAA9nAAAAAAAAAAAAAAAAAAAAEBAAAEoAQF3qAH2w8fBw4ACgD2YWEAAAB9wv4QG9UgAAAAAAYBAAMAAgAACcAGAAb8AQAAZAEAEAAAfQAAAAAAAAQADCAgECAgECAgEAQAeAAAAJYAAAAgGAAAAHAAAAAAAAAAAAAAAAAAAAAAAAAA",
          ),
        }),
      }),
    }),
    etc: dir({
      hostname: file("webdock"),
      motd: file(
        "Welcome to Web Dock 2.0 — a desktop that lives in a browser tab.\n",
      ),
      "os-release": file(
        'NAME="Web Dock"\nVERSION="2.0"\nID=webdock\nHOME_URL="webdock://home"\n',
      ),
    }),
    mnt: dir({
      host: dir({
        "README - Mount Your Computer.txt": file(
          "My Computer Mount (/mnt/host)\n=============================\n\nClick 'Connect Computer Folder' in Finder (or run 'mount' in Terminal)\nto grant Web Dock access to a folder on your Windows PC, Mac, or Linux machine.\n\n- In Chrome/Edge/Brave, edits you save under /mnt/host/<folder> write directly back to your computer disk.\n- In Safari/Firefox, you can import any folder or files from your computer into /mnt/host.\n",
        ),
      }),
    }),
    tmp: dir(),
    usr: dir({ bin: dir(), share: dir() }),
    var: dir({
      log: dir({
        "boot.log": file(
          "[ OK ] Started Window Manager\n[ OK ] Mounted virtual filesystem\n[ OK ] Reached target Desktop\n",
        ),
      }),
    }),
  });
}

/* ---------- state ---------- */
function load(): FSDir {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.type === "dir") {
        if (!parsed.children.mnt) {
          parsed.children.mnt = dir({ host: dir() });
        }
        return parsed as FSDir;
      }
    }
  } catch {
    /* ignore */
  }
  return defaults();
}

let root: FSDir = load();
const fsStore = createStore({ v: 0 });
export const useFS = () => useSelector(fsStore, (s) => s.v);

let saveTimer: number | undefined;
function touch() {
  fsStore.set((s) => ({ v: s.v + 1 }));
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(root));
    } catch {
      window.dispatchEvent(new CustomEvent("webdock:fs-error"));
    }
  }, 250);
}

export function resetFS() {
  root = defaults();
  touch();
}

/* ---------- queries ---------- */
export function getNode(path: string): FSNode | null {
  let cur: FSNode = root;
  for (const seg of path.split("/").filter(Boolean)) {
    if (cur.type !== "dir") return null;
    const next: FSNode | undefined = Object.prototype.hasOwnProperty.call(
      cur.children,
      seg,
    )
      ? cur.children[seg]
      : undefined;
    if (!next) return null;
    cur = next;
  }
  return cur;
}
export const exists = (p: string) => getNode(p) !== null;
export const isDir = (p: string) => getNode(p)?.type === "dir";
export const isFile = (p: string) => getNode(p)?.type === "file";

export interface DirEntry {
  name: string;
  path: string;
  node: FSNode;
}
export function listDir(path: string): DirEntry[] {
  const n = getNode(path);
  if (!n || n.type !== "dir") return [];
  return Object.entries(n.children)
    .map(([name, node]) => ({ name, node, path: join(path, name) }))
    .sort((a, b) => {
      if (a.node.type !== b.node.type) return a.node.type === "dir" ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, {
        numeric: true,
        sensitivity: "base",
      });
    });
}

export function sizeOf(node: FSNode): number {
  if (node.type === "file") return node.content.length;
  return Object.values(node.children).reduce((a, c) => a + sizeOf(c), 0);
}
export const totalSize = () => sizeOf(root);

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function readFile(path: string): string {
  const n = getNode(path);
  if (!n) throw new Error(`${path}: No such file or directory`);
  if (n.type === "dir") throw new Error(`${path}: Is a directory`);
  return n.content;
}

export function searchFiles(query: string, limit = 8): DirEntry[] {
  const q = query.toLowerCase();
  const out: DirEntry[] = [];
  const walk = (d: FSDir, p: string) => {
    for (const [name, node] of Object.entries(d.children)) {
      if (out.length >= limit) return;
      const path = join(p, name);
      if (name.toLowerCase().includes(q)) out.push({ name, node, path });
      if (node.type === "dir") walk(node, path);
    }
  };
  walk(root, "/");
  return out;
}

export function uniqueName(dirPath: string, base: string): string {
  const d = getNode(dirPath);
  if (!d || d.type !== "dir" || !d.children[base]) return base;
  const dot = base.lastIndexOf(".");
  const stem = dot > 0 ? base.slice(0, dot) : base;
  const ext = dot > 0 ? base.slice(dot) : "";
  for (let i = 2; i < 999; i++) {
    const cand = `${stem} (${i})${ext}`;
    if (!d.children[cand]) return cand;
  }
  return base + Date.now();
}

/* ---------- mutations ---------- */
function parentOf(path: string): FSDir {
  const p = getNode(dirname(path));
  if (!p) throw new Error(`${dirname(path)}: No such file or directory`);
  if (p.type !== "dir") throw new Error(`${dirname(path)}: Not a directory`);
  return p;
}
function validName(name: string) {
  if (
    !name ||
    [".", "..", "__proto__", "constructor", "prototype"].includes(name) ||
    name.includes("/")
  )
    throw new Error(`Invalid name: "${name}"`);
}

export function writeFile(path: string, content: string, append = false) {
  const name = basename(path);
  validName(name);
  const parent = parentOf(path);
  const existing = parent.children[name];
  if (existing?.type === "dir") throw new Error(`${path}: Is a directory`);
  const nextContent = existing && append ? existing.content + content : content;
  if (existing) {
    existing.content = nextContent;
    existing.modified = now();
  } else {
    parent.children[name] = file(nextContent);
  }
  parent.modified = now();
  touch();
  if (path.startsWith("/mnt/host/")) {
    window.dispatchEvent(
      new CustomEvent("webdock:host-sync", {
        detail: { op: "write", path, content: nextContent },
      }),
    );
  }
}

export function mkdir(path: string, recursive = false) {
  if (recursive) {
    let cur = "/";
    for (const seg of path.split("/").filter(Boolean)) {
      cur = join(cur, seg);
      if (!exists(cur)) mkdir(cur);
      else if (!isDir(cur)) throw new Error(`${cur}: Not a directory`);
    }
    return;
  }
  const name = basename(path);
  validName(name);
  const parent = parentOf(path);
  if (parent.children[name]) throw new Error(`${path}: File exists`);
  parent.children[name] = dir();
  parent.modified = now();
  touch();
  if (path.startsWith("/mnt/host/")) {
    window.dispatchEvent(
      new CustomEvent("webdock:host-sync", { detail: { op: "mkdir", path } }),
    );
  }
}

export function remove(path: string) {
  if (path === "/") throw new Error("Refusing to remove /");
  const name = basename(path);
  const parent = parentOf(path);
  if (!parent.children[name])
    throw new Error(`${path}: No such file or directory`);
  delete parent.children[name];
  parent.modified = now();
  touch();
  if (path.startsWith("/mnt/host/")) {
    window.dispatchEvent(
      new CustomEvent("webdock:host-sync", { detail: { op: "remove", path } }),
    );
  }
}

export function move(src: string, dst: string) {
  const node = getNode(src);
  if (!node) throw new Error(`${src}: No such file or directory`);
  if (src === "/") throw new Error("Cannot move /");
  let target = dst;
  if (isDir(dst)) target = join(dst, basename(src));
  if (target === src) return target;
  if (node.type === "dir" && (target + "/").startsWith(src + "/"))
    throw new Error("Cannot move a folder into itself");
  const name = basename(target);
  validName(name);
  const parent = parentOf(target);
  if (parent.children[name]) throw new Error(`${target}: File exists`);
  const srcParent = parentOf(src);
  delete srcParent.children[basename(src)];
  parent.children[name] = node;
  parent.modified = srcParent.modified = now();
  touch();
  return target;
}

export function copy(src: string, dst: string) {
  const node = getNode(src);
  if (!node) throw new Error(`${src}: No such file or directory`);
  let target = dst;
  if (isDir(dst)) target = join(dst, basename(src));
  if (node.type === "dir" && (target + "/").startsWith(src + "/"))
    throw new Error("Cannot copy a folder into itself");
  const name = basename(target);
  validName(name);
  const parent = parentOf(target);
  if (parent.children[name]) throw new Error(`${target}: File exists`);
  parent.children[name] = JSON.parse(JSON.stringify(node)) as FSNode;
  parent.modified = now();
  touch();
  return target;
}

/** Move/copy into a folder, auto-renaming on collisions. */
export function transferInto(
  src: string,
  dirPath: string,
  mode: "move" | "copy",
) {
  const name = uniqueName(dirPath, basename(src));
  const target = join(dirPath, name);
  return mode === "move" ? move(src, target) : copy(src, target);
}

/* ---------- media helpers & file types ---------- */
export const IMAGE_EXT = [
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "svg",
  "bmp",
  "avif",
];
export const AUDIO_EXT = ["mp3", "wav", "ogg", "m4a", "flac", "aac", "opus"];
export const VIDEO_EXT = ["mp4", "webm", "mov", "mkv"];
export const CODE_EXT = [
  "js",
  "jsx",
  "ts",
  "tsx",
  "json",
  "css",
  "scss",
  "html",
  "htm",
  "py",
  "rb",
  "go",
  "rs",
  "java",
  "c",
  "cpp",
  "h",
  "hpp",
  "sh",
  "bash",
  "zsh",
  "bat",
  "ps1",
  "sql",
  "php",
  "vue",
  "svelte",
  "graphql",
  "yaml",
  "yml",
  "toml",
];
export const DOC_EXT = [
  "txt",
  "md",
  "markdown",
  "rtf",
  "log",
  "csv",
  "xml",
  "ini",
  "conf",
  "env",
  "plist",
];
export const PDF_EXT = ["pdf"];
export const ARCHIVE_EXT = ["zip", "tar", "gz", "rar", "7z", "iso", "dmg"];
export const PRESENTATION_EXT = ["pptx", "ppt", "key", "odp"];
export const SPREADSHEET_EXT = ["xlsx", "xls", "ods", "numbers"];
export const WORD_EXT = ["docx", "doc", "odt", "pages"];

export const FILE_TYPES: Record<
  string,
  { ext: string[]; label: string; color: string }
> = {
  image: { ext: IMAGE_EXT, label: "Image", color: "#9333ea" },
  audio: { ext: AUDIO_EXT, label: "Audio", color: "#e11d48" },
  video: { ext: VIDEO_EXT, label: "Video", color: "#f97316" },
  code: { ext: CODE_EXT, label: "Code", color: "#16a34a" },
  text: { ext: DOC_EXT, label: "Text", color: "#64748b" },
  pdf: { ext: PDF_EXT, label: "PDF Document", color: "#dc2626" },
  archive: { ext: ARCHIVE_EXT, label: "Compressed Archive", color: "#ca8a04" },
  presentation: {
    ext: PRESENTATION_EXT,
    label: "Presentation",
    color: "#ea580c",
  },
  spreadsheet: { ext: SPREADSHEET_EXT, label: "Spreadsheet", color: "#15803d" },
  word: { ext: WORD_EXT, label: "Word Document", color: "#2563eb" },
};

export function getFileCategory(ext: string): string {
  const e = ext.toLowerCase();
  if (!e) return "document";
  for (const [key, meta] of Object.entries(FILE_TYPES)) {
    if (meta.ext.includes(e)) return key;
  }
  return "document";
}

export function getFileLabel(ext: string): string {
  const cat = getFileCategory(ext);
  return FILE_TYPES[cat]?.label || (ext ? `${ext.toUpperCase()} file` : "File");
}

export function fileToImageSrc(content: string): string {
  if (content.startsWith("data:")) return content;
  return `data:image/svg+xml;utf8,${encodeURIComponent(content)}`;
}

export function chmod(path: string, mode: string) {
  if (!/^[0-7]{3}$/.test(mode))
    throw new Error("chmod: use three octal digits, such as 755");
  const n = getNode(path);
  if (!n) throw new Error("chmod: no such file");
  n.mode = mode;
  touch();
}
export function permissions(n: FSNode) {
  const digits = n.mode || (n.type === "dir" ? "755" : "644");
  return (
    (n.type === "dir" ? "d" : "-") +
    digits
      .split("")
      .map((d) => {
        const v = +d;
        return (v & 4 ? "r" : "-") + (v & 2 ? "w" : "-") + (v & 1 ? "x" : "-");
      })
      .join("")
  );
}
export function flushFS() {
  try {
    localStorage.setItem(KEY, JSON.stringify(root));
  } catch {
    window.dispatchEvent(new Event("webdock:storage-error"));
  }
}
window.addEventListener("pagehide", flushFS);
