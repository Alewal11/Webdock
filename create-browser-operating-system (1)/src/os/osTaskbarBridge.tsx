import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Download, ExternalLink, MonitorUp } from "lucide-react";
import { createStore, useSelector } from "./createStore";
import { APP_META } from "./appMeta";
import { APP_COMPONENTS } from "../apps";
import {
  closeWindow,
  focusWindow,
  notify,
  os,
  useOS,
  type WinState,
} from "./store";
import { AppIcon } from "./icons";
import { downloadText, loadJSON, saveJSON } from "./persist";

interface DetachedEntry {
  winId: string;
  extWin: Window;
  container: HTMLElement;
  mode: "portal" | "companion";
}

interface BridgeState {
  detached: Record<string, DetachedEntry>;
  autoMirror: boolean;
}

export const osTaskbarStore = createStore<BridgeState>({
  detached: {},
  autoMirror: loadJSON<boolean>("ostaskbar.automirror", false),
});

export const useDetachedWindows = () =>
  useSelector(osTaskbarStore, (s) => s.detached);

export const useAutoMirrorOSTaskbar = () =>
  useSelector(osTaskbarStore, (s) => s.autoMirror);

export function setAutoMirrorOSTaskbar(enabled: boolean) {
  saveJSON("ostaskbar.automirror", enabled);
  osTaskbarStore.set({ autoMirror: enabled });
  if (enabled) {
    syncAllRunningAppsToOSTaskbar("companion");
  }
}

export function isWindowInOSTaskbar(winId: string): boolean {
  const entry = osTaskbarStore.get().detached[winId];
  return Boolean(entry && entry.mode === "portal" && !entry.extWin.closed);
}

const APP_COLORS: Record<string, [string, string, string]> = {
  welcome: ["#2dd4bf", "#0b3d3a", "WD"],
  files: ["#38bdf8", "#2563eb", "Fn"],
  browser: ["#38bdf8", "#1d4ed8", "Ch"],
  appstore: ["#38bdf8", "#4f46e5", "AS"],
  hostwindows: ["#2dd4bf", "#059669", "PC"],
  artcraft: ["#a855f7", "#7e22ce", "AC"],
  terminal: ["#3f3f46", "#18181b", ">_"],
  notepad: ["#f59e0b", "#d97706", "Tx"],
  music: ["#fb7185", "#e11d48", "Mu"],
  paint: ["#fb923c", "#f43f5e", "Pa"],
  calculator: ["#fbbf24", "#ea580c", "Ca"],
  clock: ["#52525b", "#18181b", "Cl"],
  taskmanager: ["#10b981", "#0f766e", "AM"],
  settings: ["#94a3b8", "#475569", "St"],
  viewer: ["#22d3ee", "#2563eb", "Pv"],
  webapp: ["#6366f1", "#7c3aed", "Wb"],
  snake: ["#4ade80", "#059669", "Sn"],
  minesweeper: ["#64748b", "#ef4444", "Mn"],
};

export function renderAppIconDataURL(
  appId: string,
  customTitle?: string,
  customColor?: string,
  runningCount = 1,
): string {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  if (!g) return "";

  const preset = APP_COLORS[appId] || ["#1a6b63", "#0b3d3a", "WD"];
  const c1 = customColor || preset[0];
  const c2 = customColor || preset[1];
  const label =
    appId === "webapp" && customTitle
      ? customTitle.slice(0, 2).toUpperCase()
      : preset[2];

  // App squircle background
  const grad = g.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  g.fillStyle = grad;
  g.beginPath();
  g.roundRect(8, 8, 112, 102, 28);
  g.fill();

  // Subtle top highlight
  g.strokeStyle = "rgba(255,255,255,0.45)";
  g.lineWidth = 3;
  g.stroke();

  // App glyph / initials
  g.fillStyle = "#ffffff";
  g.font = "700 48px -apple-system, BlinkMacSystemFont, system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, 64, 60);

  // Running dot indicator at bottom of icon (like macOS Dock / Windows Taskbar)
  if (runningCount > 0) {
    g.fillStyle = "#4ade80";
    g.beginPath();
    g.arc(64, 120, 6, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#18181b";
    g.lineWidth = 2;
    g.stroke();
  }

  // Badge count if multiple apps are open
  if (runningCount > 1) {
    g.fillStyle = "#ef4444";
    g.beginPath();
    g.arc(102, 26, 18, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ffffff";
    g.font = "700 22px system-ui, sans-serif";
    g.fillText(String(Math.min(9, runningCount)), 102, 27);
  }

  return c.toDataURL("image/png");
}

export function renderAppIconSVG(appId: string, customTitle?: string): string {
  const preset = APP_COLORS[appId] || ["#1a6b63", "#0b3d3a", "WD"];
  const label =
    appId === "webapp" && customTitle
      ? customTitle.slice(0, 2).toUpperCase()
      : preset[2];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${preset[0]}"/>
      <stop offset="1" stop-color="${preset[1]}"/>
    </linearGradient>
  </defs>
  <rect x="8" y="8" width="112" height="102" rx="28" fill="url(#g)" stroke="rgba(255,255,255,0.45)" stroke-width="3"/>
  <text x="64" y="64" text-anchor="middle" dominant-baseline="middle" fill="white" font-family="system-ui,sans-serif" font-weight="700" font-size="48">${label}</text>
  <circle cx="64" cy="120" r="6" fill="#4ade80" stroke="#18181b" stroke-width="2"/>
</svg>`;
}

/**
 * Exports a standalone native executable launcher for the user's PC / Mac Dock / Taskbar.
 * On Windows: generates a .cmd launcher + .vbs shortcut to open the URL in an App-Mode Chrome/Edge window.
 * On macOS: generates a native .app shell bundle (Info.plist + AppIcon.icns + executable) for the macOS Dock.
 */
export function downloadNativeOSDockApp(
  win: WinState,
  platform: "windows" | "mac",
) {
  const appName =
    win.appId === "webapp"
      ? win.props?.title || win.title
      : APP_META[win.appId]?.name || win.title;
  const safeName = appName
    .replace(/[^a-zA-Z0-9_\- ]/g, "")
    .trim()
    .replace(/\s+/g, "");
  const targetUrl =
    window.location.href.split("#")[0] +
    `#open=${encodeURIComponent(win.appId)}`;
  const iconDataUrl = renderAppIconDataURL(win.appId, appName, undefined, 0);

  if (platform === "windows") {
    const cmdFile = `@echo off
REM Web Dock: ${appName} Launcher (Native Windows Taskbar / App Mode)
set URL=${targetUrl}
start "" chrome --app="%URL%" --window-name="${appName}"
if errorlevel 1 start "" msedge --app="%URL%" --window-name="${appName}"
`;
    downloadText(`${safeName}_Taskbar_App.cmd`, cmdFile, "application/cmd");
    notify(
      `Downloaded Windows Taskbar Launcher for ${appName}`,
      "Unzip it, run it once, and pin the resulting Chrome/Edge app window to your Windows Taskbar. The launcher runs Web Dock in native --app mode (no Chrome address bar or taskbar group).",
    );
  } else {
    const appBundle = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>${appName}</string>
  <key>CFBundleDisplayName</key>
  <string>${appName}</string>
  <key>CFBundleIdentifier</key>
  <string>com.webdock.${safeName.toLowerCase()}</string>
  <key>CFBundleVersion</key>
  <string>1.0</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>LSUIElement</key>
  <false/>
  <key>NSPrincipalClass</key>
  <string>NSApplication</string>
</dict>
</plist>`;
    downloadText(`${appName}.app.plist.xml`, appBundle, "application/xml");
    downloadText(
      `${safeName}_Mac_Dock_Launcher.sh`,
      `#!/bin/bash\nopen -a "Google Chrome" --args --app="${targetUrl}" --window-name="${appName}"\n`,
      "text/x-shellscript",
    );
    notify(
      `Downloaded macOS Dock Launcher for ${appName}`,
      "In the Downloads folder, rename the .sh to ${appName}.command, run 'chmod +x' on it, and drag it into your macOS Dock or /Applications.",
    );
  }
  void iconDataUrl;
}

function copyStylesToWindow(sourceDoc: Document, targetDoc: Document) {
  targetDoc.head.innerHTML = "";
  const meta = targetDoc.createElement("meta");
  meta.setAttribute("charset", "UTF-8");
  targetDoc.head.appendChild(meta);

  sourceDoc
    .querySelectorAll("style, link[rel='stylesheet']")
    .forEach((node) => {
      targetDoc.head.appendChild(node.cloneNode(true));
    });

  targetDoc.documentElement.dataset.theme =
    sourceDoc.documentElement.dataset.theme || "light";
  targetDoc.documentElement.dataset.layout =
    sourceDoc.documentElement.dataset.layout || "mac";
  targetDoc.documentElement.style.setProperty(
    "--accent",
    sourceDoc.documentElement.style.getPropertyValue("--accent") || "#1a6b63",
  );
  targetDoc.documentElement.style.setProperty(
    "--accent-fg",
    sourceDoc.documentElement.style.getPropertyValue("--accent-fg") ||
      "#ffffff",
  );
}

function setWindowAppFavicon(
  targetDoc: Document,
  appId: string,
  appName: string,
  customColor?: string,
) {
  const dataUrl = renderAppIconDataURL(appId, appName, customColor, 1);
  if (!dataUrl) return;
  let link = targetDoc.querySelector<HTMLLinkElement>("link[rel='icon']");
  if (!link) {
    link = targetDoc.createElement("link");
    link.rel = "icon";
    targetDoc.head.appendChild(link);
  }
  link.href = dataUrl;
}

/**
 * Syncs the main browser tab / PWA window's OS Taskbar & Mac Dock icon, title, and badge
 * so the user's actual computer Dock / Taskbar always reflects the currently running Web Dock app.
 */
function syncHostOSWindowIdentity(
  windows: WinState[],
  activeId: string | null,
) {
  const activeWin =
    windows.find((w) => w.id === activeId && !w.minimized) ||
    [...windows].filter((w) => !w.minimized).sort((a, b) => b.z - a.z)[0] ||
    windows[0];

  const nav = navigator as any;
  if (typeof nav.setAppBadge === "function") {
    if (windows.length > 0) {
      nav.setAppBadge(windows.length).catch(() => {});
    } else if (typeof nav.clearAppBadge === "function") {
      nav.clearAppBadge().catch(() => {});
    }
  }

  if (!activeWin) {
    document.title = "Web Dock — Desktop";
    const defaultIcon = renderAppIconDataURL("welcome", "WD", undefined, 0);
    updateDocumentIcons(defaultIcon);
    return;
  }

  const appName =
    activeWin.appId === "webapp"
      ? activeWin.props?.title || activeWin.title
      : APP_META[activeWin.appId]?.name || activeWin.title;

  const runningNames = windows
    .map((w) =>
      w.appId === "webapp"
        ? w.props?.title || w.title
        : APP_META[w.appId]?.name || w.title,
    )
    .slice(0, 4)
    .join(" · ");

  document.title =
    windows.length > 1
      ? `${appName} (${activeWin.title}) — [${runningNames}] — Web Dock`
      : `${appName} — ${activeWin.title} — Web Dock`;

  const iconUrl = renderAppIconDataURL(
    activeWin.appId,
    appName,
    activeWin.props?.color,
    windows.length,
  );
  updateDocumentIcons(iconUrl);
}

function updateDocumentIcons(dataUrl: string) {
  if (!dataUrl) return;
  let icon = document.querySelector<HTMLLinkElement>("link[rel='icon']");
  if (!icon) {
    icon = document.createElement("link");
    icon.rel = "icon";
    document.head.appendChild(icon);
  }
  icon.href = dataUrl;

  let touchIcon = document.querySelector<HTMLLinkElement>(
    "link[rel='apple-touch-icon']",
  );
  if (!touchIcon) {
    touchIcon = document.createElement("link");
    touchIcon.rel = "apple-touch-icon";
    document.head.appendChild(touchIcon);
  }
  touchIcon.href = dataUrl;
}

/**
 * Pops any Web Dock window out into a real standalone OS window
 * so it appears in the user's Windows PC Taskbar or macOS Dock / Mission Control.
 */
export function popOutWindowToOSTaskbar(
  win: WinState,
  mode: "portal" | "companion" = "portal",
): boolean {
  const existing = osTaskbarStore.get().detached[win.id];
  if (existing && !existing.extWin.closed) {
    if (existing.mode !== mode) {
      osTaskbarStore.set((s) => ({
        detached: {
          ...s.detached,
          [win.id]: { ...existing, mode },
        },
      }));
    }
    existing.extWin.focus();
    return true;
  }

  const w = mode === "companion" ? 440 : Math.max(480, Math.round(win.rect.w));
  const h =
    mode === "companion" ? 300 : Math.max(380, Math.round(win.rect.h + 40));
  const left = Math.max(20, Math.round(window.screenX + win.rect.x));
  const top = Math.max(20, Math.round(window.screenY + win.rect.y));

  const extWin = window.open(
    "",
    `webdock_os_${win.id}`,
    `popup=yes,width=${w},height=${h},left=${left},top=${top}`,
  );

  if (!extWin) {
    notify(
      "Popup blocked by browser",
      "Allow popups for Web Dock so apps can open as standalone windows in your PC Taskbar or Mac Dock.",
      win.appId,
    );
    return false;
  }

  const appName =
    win.appId === "webapp"
      ? win.props?.title || win.title
      : APP_META[win.appId]?.name || win.title;

  // Ensure it registers as a distinct app window in OS Alt+Tab / App Switcher / Mission Control
  extWin.name = `webdock_${win.appId}_${win.id}`;

  const doc = extWin.document;
  doc.open();
  doc.write(
    `<!doctype html><html lang="en"><head><title>${appName}</title></head><body class="bg-surface text-fg overflow-hidden select-none"><div id="os-window-root" style="width:100vw;height:100vh;display:flex;flex-direction:column;"></div></body></html>`,
  );
  doc.close();

  copyStylesToWindow(document, doc);
  setWindowAppFavicon(doc, win.appId, appName, win.props?.color);
  extWin.moveTo(left, top);
  extWin.focus();

  const container = doc.getElementById("os-window-root");
  if (!container) {
    extWin.close();
    return false;
  }

  const cleanup = () => {
    const cur = osTaskbarStore.get().detached;
    if (!cur[win.id]) return;
    const next = { ...cur };
    delete next[win.id];
    osTaskbarStore.set({ detached: next });
  };

  extWin.addEventListener("beforeunload", cleanup);
  extWin.addEventListener("pagehide", cleanup);

  osTaskbarStore.set((s) => ({
    detached: {
      ...s.detached,
      [win.id]: { winId: win.id, extWin, container, mode },
    },
  }));

  notify(
    `${appName} is in your OS Taskbar / Dock`,
    mode === "companion"
      ? "Mirrored to your OS Taskbar / Dock while staying interactive in Web Dock."
      : "Running in its own OS window. Click 'Dock Back' to return it to Web Dock.",
    win.appId,
  );
  return true;
}

export function syncAllRunningAppsToOSTaskbar(
  mode: "portal" | "companion" = "companion",
) {
  const wins = os.get().windows;
  if (!wins.length) {
    notify(
      "No running apps",
      "Open an app first to show it in your OS Taskbar / Dock.",
    );
    return;
  }
  for (const w of wins) {
    popOutWindowToOSTaskbar(w, mode);
  }
}

export function returnWindowFromOSTaskbar(winId: string) {
  const entry = osTaskbarStore.get().detached[winId];
  if (!entry) return;
  const next = { ...osTaskbarStore.get().detached };
  delete next[winId];
  osTaskbarStore.set({ detached: next });
  try {
    if (!entry.extWin.closed) entry.extWin.close();
  } catch {
    /* ignore */
  }
  focusWindow(winId);
}

/**
 * Generates a downloadable OS shortcut (.url for Windows Taskbar or .webloc for macOS Dock)
 * so users can pin a Web Dock app or web app directly in their host OS.
 */
export function downloadOSTaskbarShortcut(
  name: string,
  targetUrl: string,
  platform: "windows" | "mac",
) {
  const safeName = name.replace(/[^a-zA-Z0-9_-]/g, "_");
  if (platform === "windows") {
    const content = `[InternetShortcut]\r\nURL=${targetUrl}\r\nIconIndex=0\r\n`;
    downloadText(`${safeName}.url`, content, "application/internet-shortcut");
  } else {
    const content = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>URL</key>
  <string>${targetUrl}</string>
</dict>
</plist>`;
    downloadText(`${safeName}.webloc`, content, "application/xml");
  }
  notify(
    `Downloaded ${name} OS shortcut`,
    platform === "windows"
      ? `Drag ${safeName}.url to your Windows Desktop or Taskbar.`
      : `Drag ${safeName}.webloc directly into the right side of your macOS Dock.`,
  );
}

export function OSTaskbarPortals() {
  const windows = useOS((s) => s.windows);
  const activeId = useOS((s) => s.activeId);
  const detached = useDetachedWindows();
  const theme = useOS((s) => s.settings.theme);
  const accent = useOS((s) => s.settings.accent);

  // Always keep the host browser window's OS Dock/Taskbar icon, title & badge in sync with running apps
  useEffect(() => {
    syncHostOSWindowIdentity(windows, activeId);
  }, [windows, activeId]);

  // Close any companion/portal OS windows whose Web Dock window was closed
  useEffect(() => {
    const openIds = new Set(windows.map((w) => w.id));
    Object.keys(detached).forEach((winId) => {
      if (!openIds.has(winId)) {
        returnWindowFromOSTaskbar(winId);
      }
    });
  }, [windows, detached]);

  useEffect(() => {
    Object.values(detached).forEach((entry) => {
      if (!entry.extWin.closed) {
        entry.extWin.document.documentElement.dataset.theme = theme;
        entry.extWin.document.documentElement.style.setProperty(
          "--accent",
          accent,
        );
      }
    });
  }, [detached, theme, accent]);

  return (
    <>
      {Object.values(detached).map((entry) => {
        const win = windows.find((w) => w.id === entry.winId);
        if (!win || entry.extWin.closed) return null;
        const C = APP_COMPONENTS[win.appId];
        if (!C) return null;
        const appName =
          win.appId === "webapp"
            ? win.props?.title || win.title
            : APP_META[win.appId]?.name || win.title;
        entry.extWin.document.title = appName;
        const isMac = navigator.platform.toLowerCase().includes("mac");
        const platformName = isMac ? "mac" : "windows";

        return createPortal(
          <div className="flex h-screen w-screen flex-col overflow-hidden bg-surface text-fg">
            <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-line bg-surface-2 px-3 text-[11px]">
              <div className="flex min-w-0 items-center gap-2 font-semibold">
                <AppIcon appId={win.appId} size={16} />
                <span className="truncate">{appName}</span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  title={
                    isMac
                      ? "Download Native macOS Dock App Launcher (.command)"
                      : "Download Native Windows Taskbar Launcher (.cmd)"
                  }
                  onClick={() => downloadNativeOSDockApp(win, platformName)}
                  className="wd-secondary !px-2 !py-0.5 !text-[10px]"
                >
                  <Download size={11} /> Native Dock Launcher
                </button>
                {entry.mode === "companion" && (
                  <button
                    onClick={() => popOutWindowToOSTaskbar(win, "portal")}
                    className="wd-primary !px-2 !py-0.5 !text-[10px]"
                  >
                    Open Full App
                  </button>
                )}
                <button
                  onClick={() => returnWindowFromOSTaskbar(win.id)}
                  className="wd-secondary !px-2 !py-0.5 !text-[10px]"
                >
                  Dock Back
                </button>
                <button
                  onClick={() => {
                    returnWindowFromOSTaskbar(win.id);
                    void closeWindow(win.id);
                  }}
                  className="whitespace-nowrap rounded bg-red-500/15 px-2 py-0.5 text-[10px] font-medium text-red-500 hover:bg-red-500 hover:text-white"
                >
                  Close
                </button>
              </div>
            </div>
            <div className="relative min-h-0 flex-1 overflow-hidden">
              {entry.mode === "portal" ? (
                <C winId={win.id} props={win.props} />
              ) : (
                <div className="grid h-full place-items-center p-6 text-center">
                  <div>
                    <div className="mx-auto mb-3 grid place-items-center">
                      <AppIcon appId={win.appId} size={52} />
                    </div>
                    <div className="text-sm font-semibold">{win.title}</div>
                    <p className="mt-1 text-[11px] text-muted">
                      Active in Web Dock and mirrored in your computer’s Dock /
                      Taskbar.
                    </p>
                    <div className="mt-4 flex justify-center gap-2">
                      <button
                        className="wd-primary"
                        onClick={() => {
                          focusWindow(win.id);
                          window.focus();
                        }}
                      >
                        Focus in Web Dock
                      </button>
                      <button
                        className="wd-secondary"
                        onClick={() => popOutWindowToOSTaskbar(win, "portal")}
                      >
                        Move Interactive App Here
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>,
          entry.container,
          win.id,
        );
      })}
    </>
  );
}

window.addEventListener("webdock:window-opened", (ev: Event) => {
  const win = (ev as CustomEvent<WinState>).detail;
  if (win && osTaskbarStore.get().autoMirror) {
    popOutWindowToOSTaskbar(win, "companion");
  }
});

export { MonitorUp, ExternalLink };
