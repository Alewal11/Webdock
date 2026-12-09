import { useEffect } from "react";
import {
  ask,
  closeWindow,
  focusWindow,
  minimizeWindow,
  openApp,
  os,
  setPanel,
  setSettings,
  showDesktop,
  toggleMaximize,
  type MenuItem,
  type WinState,
} from "./store";
import { APP_META } from "./appMeta";
import { HOME, mkdir, uniqueName, writeFile } from "./fs";
import { HOST_MOUNT, refreshHostMounts } from "./hostFS";
import {
  CRAFT_APPS,
  GOOGLE_APPS,
  launchGoogleApp,
  launchStoreWebApp,
  STORE_WEB_APPS,
} from "./catalog";
import { launchCraft } from "../apps/ArtCraft";
import { nextWallpaper } from "../components/Wallpaper";
import {
  downloadOSTaskbarShortcut,
  popOutWindowToOSTaskbar,
} from "./osTaskbarBridge";
import { openPath } from "./open";

export interface AppCommandEventDetail {
  winId?: string;
  appId: string;
  cmd: string;
  payload?: any;
}

export function dispatchAppCommand(
  appId: string,
  cmd: string,
  payload?: any,
  winId?: string,
) {
  const targetWinId =
    winId ||
    os
      .get()
      .windows.filter((w) => w.appId === appId)
      .sort((a, b) => b.z - a.z)[0]?.id;
  window.dispatchEvent(
    new CustomEvent<AppCommandEventDetail>("webdock:app-cmd", {
      detail: { winId: targetWinId, appId, cmd, payload },
    }),
  );
}

export function useAppCommands(
  winId: string,
  appId: string,
  handler: (cmd: string, payload?: any) => void,
) {
  useEffect(() => {
    const listener = (ev: Event) => {
      const detail = (ev as CustomEvent<AppCommandEventDetail>).detail;
      if (!detail || detail.appId !== appId) return;
      if (detail.winId && detail.winId !== winId) return;
      handler(detail.cmd, detail.payload);
    };
    window.addEventListener("webdock:app-cmd", listener);
    return () => window.removeEventListener("webdock:app-cmd", listener);
  }, [winId, appId, handler]);
}

export interface QuickActionItem {
  label: string;
  onClick: () => void;
  accent?: boolean;
}

export interface AppTopBarConfig {
  appName: string;
  menus: { label: string; items: MenuItem[] }[];
  quickActions: QuickActionItem[];
}

function makeWindowMenu(activeWin: WinState | undefined): MenuItem[] {
  const wins = os.get().windows;
  return [
    {
      label: "Minimize Active Window",
      disabled: !activeWin,
      onClick: () => activeWin && minimizeWindow(activeWin.id),
    },
    {
      label: "Maximize / Restore Active Window",
      disabled: !activeWin,
      onClick: () => activeWin && toggleMaximize(activeWin.id),
    },
    {
      label: "Show Active App in PC Taskbar / Mac Dock",
      disabled: !activeWin,
      onClick: () => activeWin && popOutWindowToOSTaskbar(activeWin),
    },
    {
      label: "Stream Open PC / Mac Window into Web Dock...",
      onClick: () => openApp("hostwindows"),
    },
    { separator: true },
    {
      label: "Mission Control",
      hint: "F3",
      onClick: () => setPanel("overview"),
    },
    { label: "Show Desktop", onClick: showDesktop },
    ...(wins.length
      ? [
          { separator: true },
          ...wins.map((w) => ({
            label: `${w.id === activeWin?.id ? "✓ " : ""}${w.title}`,
            onClick: () => focusWindow(w.id),
          })),
        ]
      : []),
  ];
}

function makeHelpMenu(appName: string): MenuItem[] {
  return [
    {
      label: `${appName} Help & Welcome Guide`,
      onClick: () => openPath(`${HOME}/Documents/Welcome to Web Dock.md`),
    },
    {
      label: "Keyboard Shortcuts",
      hint: "Ctrl+K",
      onClick: () =>
        void ask.alert(
          "Web Dock Keyboard Shortcuts",
          "Ctrl/Cmd+K or Alt+Space: Spotlight Command Palette\nF3 or Ctrl+Up: Mission Control\nCtrl+Alt+T: Open Terminal\nCtrl/Cmd+S: Save in TextEdit / Paint\nDrag window to edges or corners: Snap Layouts",
        ),
    },
    {
      label: "Customize Top Bar...",
      onClick: () =>
        window.dispatchEvent(new CustomEvent("webdock:customize-topbar")),
    },
  ];
}

export function getAppTopBarConfig(
  activeWin: WinState | undefined,
): AppTopBarConfig {
  const appId = activeWin?.appId || "files";
  const meta = APP_META[appId] || APP_META.files;
  const appName =
    appId === "webapp"
      ? activeWin?.props?.title || activeWin?.title || "Web App"
      : meta.name;
  const winMenu = makeWindowMenu(activeWin);
  const helpMenu = makeHelpMenu(appName);

  switch (appId) {
    case "files":
      return {
        appName:
          os.get().settings.layout === "windows" ? "File Explorer" : "Finder",
        menus: [
          {
            label: "File",
            items: [
              {
                label: "New Finder Window",
                onClick: () => openApp("files"),
              },
              {
                label: "New Folder",
                onClick: () =>
                  activeWin
                    ? dispatchAppCommand("files", "new-folder", undefined, activeWin.id)
                    : mkdir(
                        `${HOME}/Desktop/${uniqueName(`${HOME}/Desktop`, "New Folder")}`,
                      ),
              },
              {
                label: "New Text Document",
                onClick: () =>
                  activeWin
                    ? dispatchAppCommand("files", "new-file", undefined, activeWin.id)
                    : writeFile(
                        `${HOME}/Desktop/${uniqueName(`${HOME}/Desktop`, "Untitled.txt")}`,
                        "",
                      ),
              },
              { separator: true },
              {
                label: "Connect Computer Folder (/mnt/host)...",
                onClick: () =>
                  activeWin
                    ? dispatchAppCommand("files", "mount-host", undefined, activeWin.id)
                    : openApp("files", { path: HOST_MOUNT }),
              },
              {
                label: "Import Files from Computer...",
                onClick: () =>
                  activeWin
                    ? dispatchAppCommand("files", "import-files", undefined, activeWin.id)
                    : openApp("files", { path: HOST_MOUNT }),
              },
              { separator: true },
              {
                label: "Close Window",
                disabled: !activeWin,
                onClick: () => activeWin && void closeWindow(activeWin.id),
              },
            ],
          },
          {
            label: "View",
            items: [
              {
                label: "as Icons (Grid)",
                onClick: () =>
                  dispatchAppCommand("files", "view", "grid", activeWin?.id),
              },
              {
                label: "as List",
                onClick: () =>
                  dispatchAppCommand("files", "view", "list", activeWin?.id),
              },
              {
                label: "as Columns",
                onClick: () =>
                  dispatchAppCommand("files", "view", "columns", activeWin?.id),
              },
              { separator: true },
              {
                label: "Refresh Computer Mounts",
                onClick: () => void refreshHostMounts(),
              },
            ],
          },
          {
            label: "Go",
            items: [
              {
                label: "Home (/Users/webdock)",
                onClick: () =>
                  dispatchAppCommand("files", "go", HOME, activeWin?.id),
              },
              {
                label: "My Computer (/mnt/host)",
                onClick: () =>
                  dispatchAppCommand("files", "go", HOST_MOUNT, activeWin?.id),
              },
              {
                label: "Desktop",
                onClick: () =>
                  dispatchAppCommand(
                    "files",
                    "go",
                    `${HOME}/Desktop`,
                    activeWin?.id,
                  ),
              },
              {
                label: "Documents",
                onClick: () =>
                  dispatchAppCommand(
                    "files",
                    "go",
                    `${HOME}/Documents`,
                    activeWin?.id,
                  ),
              },
              {
                label: "Pictures",
                onClick: () =>
                  dispatchAppCommand(
                    "files",
                    "go",
                    `${HOME}/Pictures`,
                    activeWin?.id,
                  ),
              },
              {
                label: "Music",
                onClick: () =>
                  dispatchAppCommand(
                    "files",
                    "go",
                    `${HOME}/Music`,
                    activeWin?.id,
                  ),
              },
              {
                label: "Applications",
                onClick: () =>
                  dispatchAppCommand(
                    "files",
                    "go",
                    `${HOME}/Applications`,
                    activeWin?.id,
                  ),
              },
              {
                label: "Trash",
                onClick: () =>
                  dispatchAppCommand(
                    "files",
                    "go",
                    `${HOME}/.Trash`,
                    activeWin?.id,
                  ),
              },
            ],
          },
          { label: "Window", items: winMenu },
          { label: "Help", items: helpMenu },
        ],
        quickActions: [
          {
            label: "+ Folder",
            onClick: () =>
              dispatchAppCommand("files", "new-folder", undefined, activeWin?.id),
          },
          {
            label: "Connect PC Folder",
            accent: true,
            onClick: () =>
              activeWin
                ? dispatchAppCommand("files", "mount-host", undefined, activeWin.id)
                : openApp("files", { path: HOST_MOUNT }),
          },
          {
            label: "Columns",
            onClick: () =>
              dispatchAppCommand("files", "view", "columns", activeWin?.id),
          },
        ],
      };

    case "terminal":
      return {
        appName: "Terminal",
        menus: [
          {
            label: "Shell",
            items: [
              {
                label: "New Tab",
                hint: "Ctrl+T",
                onClick: () =>
                  dispatchAppCommand("terminal", "new-tab", undefined, activeWin?.id),
              },
              {
                label: "New Terminal Window",
                onClick: () => openApp("terminal"),
              },
              { separator: true },
              {
                label: "Clear Screen (clear)",
                hint: "Ctrl+L",
                onClick: () =>
                  dispatchAppCommand("terminal", "run", "clear", activeWin?.id),
              },
              {
                label: "Mount Computer Folder (mount)",
                onClick: () =>
                  dispatchAppCommand("terminal", "run", "mount", activeWin?.id),
              },
            ],
          },
          {
            label: "Commands",
            items: [
              {
                label: "System Info (neofetch)",
                onClick: () =>
                  dispatchAppCommand(
                    "terminal",
                    "run",
                    "neofetch",
                    activeWin?.id,
                  ),
              },
              {
                label: "List All Files (ls -la)",
                onClick: () =>
                  dispatchAppCommand("terminal", "run", "ls -la", activeWin?.id),
              },
              {
                label: "Directory Tree (tree)",
                onClick: () =>
                  dispatchAppCommand("terminal", "run", "tree", activeWin?.id),
              },
              {
                label: "Running Processes (ps)",
                onClick: () =>
                  dispatchAppCommand("terminal", "run", "ps", activeWin?.id),
              },
              {
                label: "Edit Notes in Nano",
                onClick: () =>
                  dispatchAppCommand(
                    "terminal",
                    "run",
                    "nano ~/Documents/notes.txt",
                    activeWin?.id,
                  ),
              },
            ],
          },
          {
            label: "Theme",
            items: [
              {
                label: "macOS Basic",
                onClick: () => setSettings({ terminalTheme: "mac" }),
              },
              {
                label: "Dracula",
                onClick: () => setSettings({ terminalTheme: "dracula" }),
              },
              {
                label: "Solarized Dark",
                onClick: () => setSettings({ terminalTheme: "solarized" }),
              },
              {
                label: "Matrix Green",
                onClick: () => setSettings({ terminalTheme: "matrix" }),
              },
              { separator: true },
              {
                label: "Larger Font",
                onClick: () =>
                  setSettings({
                    terminalSize: Math.min(24, os.get().settings.terminalSize + 1),
                  }),
              },
              {
                label: "Smaller Font",
                onClick: () =>
                  setSettings({
                    terminalSize: Math.max(10, os.get().settings.terminalSize - 1),
                  }),
              },
            ],
          },
          { label: "Window", items: winMenu },
          { label: "Help", items: helpMenu },
        ],
        quickActions: [
          {
            label: "+ Shell Tab",
            onClick: () =>
              dispatchAppCommand("terminal", "new-tab", undefined, activeWin?.id),
          },
          {
            label: "neofetch",
            accent: true,
            onClick: () =>
              dispatchAppCommand("terminal", "run", "neofetch", activeWin?.id),
          },
          {
            label: "ls -la",
            onClick: () =>
              dispatchAppCommand("terminal", "run", "ls -la", activeWin?.id),
          },
          {
            label: "Clear",
            onClick: () =>
              dispatchAppCommand("terminal", "run", "clear", activeWin?.id),
          },
        ],
      };

    case "notepad":
      return {
        appName: "TextEdit",
        menus: [
          {
            label: "File",
            items: [
              {
                label: "New Document Tab",
                onClick: () =>
                  dispatchAppCommand("notepad", "new-doc", undefined, activeWin?.id),
              },
              {
                label: "Open File...",
                hint: "Ctrl+O",
                onClick: () =>
                  dispatchAppCommand("notepad", "open", undefined, activeWin?.id),
              },
              {
                label: "Save",
                hint: "Ctrl+S",
                onClick: () =>
                  dispatchAppCommand("notepad", "save", undefined, activeWin?.id),
              },
              {
                label: "Save As...",
                hint: "Ctrl+Shift+S",
                onClick: () =>
                  dispatchAppCommand("notepad", "save-as", undefined, activeWin?.id),
              },
              {
                label: "Export to Computer Downloads",
                onClick: () =>
                  dispatchAppCommand("notepad", "export", undefined, activeWin?.id),
              },
            ],
          },
          {
            label: "Format",
            items: [
              {
                label: "Toggle Monospace / Sans Font",
                onClick: () =>
                  dispatchAppCommand(
                    "notepad",
                    "toggle-mono",
                    undefined,
                    activeWin?.id,
                  ),
              },
              {
                label: "Toggle Word Wrap",
                onClick: () =>
                  dispatchAppCommand(
                    "notepad",
                    "toggle-wrap",
                    undefined,
                    activeWin?.id,
                  ),
              },
              { separator: true },
              {
                label: "Insert Markdown Heading",
                onClick: () =>
                  dispatchAppCommand(
                    "notepad",
                    "insert",
                    "\n## Heading\n",
                    activeWin?.id,
                  ),
              },
              {
                label: "Insert Checklist Item",
                onClick: () =>
                  dispatchAppCommand(
                    "notepad",
                    "insert",
                    "\n- [ ] Task item",
                    activeWin?.id,
                  ),
              },
            ],
          },
          {
            label: "View",
            items: [
              {
                label: "Toggle Live Markdown Preview",
                onClick: () =>
                  dispatchAppCommand(
                    "notepad",
                    "toggle-preview",
                    undefined,
                    activeWin?.id,
                  ),
              },
              {
                label: "Increase Font Size",
                onClick: () =>
                  dispatchAppCommand("notepad", "font-delta", 2, activeWin?.id),
              },
              {
                label: "Decrease Font Size",
                onClick: () =>
                  dispatchAppCommand("notepad", "font-delta", -2, activeWin?.id),
              },
            ],
          },
          { label: "Window", items: winMenu },
          { label: "Help", items: helpMenu },
        ],
        quickActions: [
          {
            label: "+ Doc Tab",
            onClick: () =>
              dispatchAppCommand("notepad", "new-doc", undefined, activeWin?.id),
          },
          {
            label: "Save",
            accent: true,
            onClick: () =>
              dispatchAppCommand("notepad", "save", undefined, activeWin?.id),
          },
          {
            label: "Markdown Preview",
            onClick: () =>
              dispatchAppCommand(
                "notepad",
                "toggle-preview",
                undefined,
                activeWin?.id,
              ),
          },
        ],
      };

    case "paint":
      return {
        appName: "Paint",
        menus: [
          {
            label: "File",
            items: [
              {
                label: "New Canvas",
                onClick: () =>
                  dispatchAppCommand("paint", "new", undefined, activeWin?.id),
              },
              {
                label: "Open Image...",
                onClick: () =>
                  dispatchAppCommand("paint", "open", undefined, activeWin?.id),
              },
              {
                label: "Save PNG to Pictures",
                hint: "Ctrl+S",
                onClick: () =>
                  dispatchAppCommand("paint", "save", undefined, activeWin?.id),
              },
              {
                label: "Set Drawing as Desktop Wallpaper",
                onClick: () =>
                  dispatchAppCommand(
                    "paint",
                    "set-wallpaper",
                    undefined,
                    activeWin?.id,
                  ),
              },
            ],
          },
          {
            label: "Edit",
            items: [
              {
                label: "Undo",
                hint: "Ctrl+Z",
                onClick: () =>
                  dispatchAppCommand("paint", "undo", undefined, activeWin?.id),
              },
              {
                label: "Redo",
                hint: "Ctrl+Shift+Z",
                onClick: () =>
                  dispatchAppCommand("paint", "redo", undefined, activeWin?.id),
              },
            ],
          },
          {
            label: "Tools",
            items: [
              {
                label: "Brush",
                onClick: () =>
                  dispatchAppCommand("paint", "tool", "brush", activeWin?.id),
              },
              {
                label: "Eraser",
                onClick: () =>
                  dispatchAppCommand("paint", "tool", "eraser", activeWin?.id),
              },
              {
                label: "Fill Bucket",
                onClick: () =>
                  dispatchAppCommand("paint", "tool", "fill", activeWin?.id),
              },
              {
                label: "Color Picker",
                onClick: () =>
                  dispatchAppCommand("paint", "tool", "picker", activeWin?.id),
              },
              {
                label: "Rectangle",
                onClick: () =>
                  dispatchAppCommand("paint", "tool", "rect", activeWin?.id),
              },
              {
                label: "Ellipse",
                onClick: () =>
                  dispatchAppCommand("paint", "tool", "ellipse", activeWin?.id),
              },
            ],
          },
          {
            label: "Layers",
            items: [
              {
                label: "Add New Layer",
                onClick: () =>
                  dispatchAppCommand(
                    "paint",
                    "add-layer",
                    undefined,
                    activeWin?.id,
                  ),
              },
              {
                label: "Toggle Layers Sidebar",
                onClick: () =>
                  dispatchAppCommand(
                    "paint",
                    "toggle-layers",
                    undefined,
                    activeWin?.id,
                  ),
              },
            ],
          },
          { label: "Window", items: winMenu },
          { label: "Help", items: helpMenu },
        ],
        quickActions: [
          {
            label: "Brush",
            onClick: () =>
              dispatchAppCommand("paint", "tool", "brush", activeWin?.id),
          },
          {
            label: "Fill",
            onClick: () =>
              dispatchAppCommand("paint", "tool", "fill", activeWin?.id),
          },
          {
            label: "+ Layer",
            onClick: () =>
              dispatchAppCommand("paint", "add-layer", undefined, activeWin?.id),
          },
          {
            label: "Set Wallpaper",
            accent: true,
            onClick: () =>
              dispatchAppCommand(
                "paint",
                "set-wallpaper",
                undefined,
                activeWin?.id,
              ),
          },
        ],
      };

    case "browser":
    case "webapp":
      return {
        appName,
        menus: [
          {
            label: "File",
            items: [
              {
                label: "New Browser Tab",
                onClick: () =>
                  appId === "browser"
                    ? dispatchAppCommand(
                        "browser",
                        "new-tab",
                        undefined,
                        activeWin?.id,
                      )
                    : openApp("browser"),
              },
              {
                label: "New Chrome Window",
                onClick: () => openApp("browser"),
              },
              ...(appId === "webapp"
                ? [
                    {
                      label: "Toggle In-Dock Workspace Editor",
                      onClick: () =>
                        dispatchAppCommand(
                          "webapp",
                          "toggle-workspace",
                          undefined,
                          activeWin?.id,
                        ),
                    },
                  ]
                : []),
            ],
          },
          {
            label: "Navigate",
            items: [
              {
                label: "Home / New Tab",
                onClick: () =>
                  dispatchAppCommand(
                    appId,
                    "navigate",
                    "webdock://newtab",
                    activeWin?.id,
                  ),
              },
              {
                label: "Reload Page",
                onClick: () =>
                  dispatchAppCommand(appId, "reload", undefined, activeWin?.id),
              },
              {
                label: "Wikipedia Main Page",
                onClick: () =>
                  dispatchAppCommand(
                    appId,
                    "navigate",
                    "https://en.m.wikipedia.org/wiki/Main_Page",
                    activeWin?.id,
                  ),
              },
              {
                label: "Local Sample HTML",
                onClick: () =>
                  dispatchAppCommand(
                    appId,
                    "navigate",
                    `file://${HOME}/Documents/sample.html`,
                    activeWin?.id,
                  ),
              },
            ],
          },
          {
            label: "Google Apps",
            items: GOOGLE_APPS.map((g) => ({
              label: `Open ${g.name} in Web Dock`,
              onClick: () => launchGoogleApp(g.id),
            })),
          },
          { label: "Window", items: winMenu },
          { label: "Help", items: helpMenu },
        ],
        quickActions:
          appId === "browser"
            ? [
                {
                  label: "+ Tab",
                  onClick: () =>
                    dispatchAppCommand(
                      "browser",
                      "new-tab",
                      undefined,
                      activeWin?.id,
                    ),
                },
                {
                  label: "Reload",
                  onClick: () =>
                    dispatchAppCommand(
                      "browser",
                      "reload",
                      undefined,
                      activeWin?.id,
                    ),
                },
                {
                  label: "YouTube",
                  accent: true,
                  onClick: () => launchGoogleApp("youtube"),
                },
              ]
            : [
                {
                  label: "Reload",
                  onClick: () =>
                    dispatchAppCommand(
                      "webapp",
                      "reload",
                      undefined,
                      activeWin?.id,
                    ),
                },
                {
                  label: "In-Dock Editor",
                  accent: true,
                  onClick: () =>
                    dispatchAppCommand(
                      "webapp",
                      "toggle-workspace",
                      undefined,
                      activeWin?.id,
                    ),
                },
              ],
      };

    case "music":
      return {
        appName: "Music",
        menus: [
          {
            label: "File",
            items: [
              {
                label: "Import Audio Files (.mp3, .wav, .ogg)...",
                onClick: () =>
                  dispatchAppCommand("music", "import", undefined, activeWin?.id),
              },
              {
                label: "Open Music Folder in Finder",
                onClick: () => openApp("files", { path: `${HOME}/Music` }),
              },
            ],
          },
          {
            label: "Playback",
            items: [
              {
                label: "Play / Pause",
                onClick: () =>
                  dispatchAppCommand("music", "toggle", undefined, activeWin?.id),
              },
              {
                label: "Next Track",
                onClick: () =>
                  dispatchAppCommand("music", "next", undefined, activeWin?.id),
              },
              {
                label: "Previous Track",
                onClick: () =>
                  dispatchAppCommand("music", "prev", undefined, activeWin?.id),
              },
              {
                label: "Toggle Repeat",
                onClick: () =>
                  dispatchAppCommand("music", "loop", undefined, activeWin?.id),
              },
            ],
          },
          { label: "Window", items: winMenu },
          { label: "Help", items: helpMenu },
        ],
        quickActions: [
          {
            label: "Play / Pause",
            accent: true,
            onClick: () =>
              dispatchAppCommand("music", "toggle", undefined, activeWin?.id),
          },
          {
            label: "Next",
            onClick: () =>
              dispatchAppCommand("music", "next", undefined, activeWin?.id),
          },
          {
            label: "+ Import Audio",
            onClick: () =>
              dispatchAppCommand("music", "import", undefined, activeWin?.id),
          },
        ],
      };

    case "calculator":
      return {
        appName: "Calculator",
        menus: [
          {
            label: "Mode",
            items: [
              {
                label: "Standard Calculator",
                onClick: () =>
                  dispatchAppCommand(
                    "calculator",
                    "scientific",
                    false,
                    activeWin?.id,
                  ),
              },
              {
                label: "Scientific Calculator",
                onClick: () =>
                  dispatchAppCommand(
                    "calculator",
                    "scientific",
                    true,
                    activeWin?.id,
                  ),
              },
            ],
          },
          {
            label: "History",
            items: [
              {
                label: "Toggle History Tape",
                onClick: () =>
                  dispatchAppCommand(
                    "calculator",
                    "toggle-tape",
                    undefined,
                    activeWin?.id,
                  ),
              },
              {
                label: "Clear Display (C)",
                onClick: () =>
                  dispatchAppCommand("calculator", "clear", undefined, activeWin?.id),
              },
            ],
          },
          { label: "Window", items: winMenu },
          { label: "Help", items: helpMenu },
        ],
        quickActions: [
          {
            label: "Scientific",
            accent: true,
            onClick: () =>
              dispatchAppCommand(
                "calculator",
                "toggle-scientific",
                undefined,
                activeWin?.id,
              ),
          },
          {
            label: "History Tape",
            onClick: () =>
              dispatchAppCommand(
                "calculator",
                "toggle-tape",
                undefined,
                activeWin?.id,
              ),
          },
          {
            label: "Clear",
            onClick: () =>
              dispatchAppCommand("calculator", "clear", undefined, activeWin?.id),
          },
        ],
      };

    case "appstore":
      return {
        appName: "App Store",
        menus: [
          {
            label: "Categories",
            items: [
              {
                label: "Discover",
                onClick: () =>
                  dispatchAppCommand(
                    "appstore",
                    "tab",
                    "discover",
                    activeWin?.id,
                  ),
              },
              {
                label: "Google Workspace",
                onClick: () =>
                  dispatchAppCommand("appstore", "tab", "google", activeWin?.id),
              },
              {
                label: "ArtCraft Creative Suite",
                onClick: () =>
                  dispatchAppCommand(
                    "appstore",
                    "tab",
                    "artcraft",
                    activeWin?.id,
                  ),
              },
              {
                label: "Web & Cloud Apps",
                onClick: () =>
                  dispatchAppCommand(
                    "appstore",
                    "tab",
                    "webapps",
                    activeWin?.id,
                  ),
              },
              {
                label: "Installed Apps",
                onClick: () =>
                  dispatchAppCommand(
                    "appstore",
                    "tab",
                    "installed",
                    activeWin?.id,
                  ),
              },
            ],
          },
          {
            label: "Developer",
            items: [
              {
                label: "Install Custom Web App URL...",
                onClick: () =>
                  dispatchAppCommand("appstore", "tab", "custom", activeWin?.id),
              },
              {
                label: "Download Web Dock OS Shortcut",
                onClick: () =>
                  downloadOSTaskbarShortcut(
                    "Web_Dock",
                    window.location.href,
                    os.get().settings.layout === "windows" ? "windows" : "mac",
                  ),
              },
            ],
          },
          { label: "Window", items: winMenu },
          { label: "Help", items: helpMenu },
        ],
        quickActions: [
          {
            label: "Discover",
            onClick: () =>
              dispatchAppCommand("appstore", "tab", "discover", activeWin?.id),
          },
          {
            label: "Google Suite",
            onClick: () =>
              dispatchAppCommand("appstore", "tab", "google", activeWin?.id),
          },
          {
            label: "+ Install URL",
            accent: true,
            onClick: () =>
              dispatchAppCommand("appstore", "tab", "custom", activeWin?.id),
          },
        ],
      };

    case "artcraft":
      return {
        appName: "ArtCraft",
        menus: [
          {
            label: "Creative",
            items: CRAFT_APPS.filter((a) => a.category === "Creative").map(
              (a) => ({
                label: `Open ${a.name}`,
                onClick: () => launchCraft(a.id),
              }),
            ),
          },
          {
            label: "3D & Motion",
            items: CRAFT_APPS.filter((a) => a.category === "3D & Motion").map(
              (a) => ({
                label: `Open ${a.name}`,
                onClick: () => launchCraft(a.id),
              }),
            ),
          },
          {
            label: "Office & CAD",
            items: CRAFT_APPS.filter((a) => a.category === "Office & CAD").map(
              (a) => ({
                label: `Open ${a.name}`,
                onClick: () => launchCraft(a.id),
              }),
            ),
          },
          { label: "Window", items: winMenu },
          { label: "Help", items: helpMenu },
        ],
        quickActions: [
          {
            label: "PhotoCraft",
            accent: true,
            onClick: () => launchCraft("photocraft"),
          },
          {
            label: "VectorCraft",
            onClick: () => launchCraft("vectorcraft"),
          },
          {
            label: "Host URLs",
            onClick: () => openApp("settings", { tab: "apps" }),
          },
        ],
      };

    case "hostwindows":
      return {
        appName: "PC / Mac Windows",
        menus: [
          {
            label: "Capture",
            items: [
              {
                label: "Connect Open PC / Mac Window...",
                onClick: () =>
                  dispatchAppCommand(
                    "hostwindows",
                    "connect",
                    undefined,
                    activeWin?.id,
                  ),
              },
              {
                label: "New PC / Mac Window Slot",
                onClick: () => openApp("hostwindows"),
              },
              {
                label: "Save Snapshot to Pictures",
                onClick: () =>
                  dispatchAppCommand(
                    "hostwindows",
                    "snapshot",
                    undefined,
                    activeWin?.id,
                  ),
              },
            ],
          },
          { label: "Window", items: winMenu },
          { label: "Help", items: helpMenu },
        ],
        quickActions: [
          {
            label: "Connect PC / Mac Window",
            accent: true,
            onClick: () =>
              dispatchAppCommand(
                "hostwindows",
                "connect",
                undefined,
                activeWin?.id,
              ),
          },
          {
            label: "+ Slot",
            onClick: () => openApp("hostwindows"),
          },
          {
            label: "Snapshot",
            onClick: () =>
              dispatchAppCommand(
                "hostwindows",
                "snapshot",
                undefined,
                activeWin?.id,
              ),
          },
        ],
      };

    case "settings":
      return {
        appName: "System Settings",
        menus: [
          {
            label: "Panes",
            items: [
              {
                label: "Wallpaper Studio",
                onClick: () => openApp("settings", { tab: "personalization" }),
              },
              {
                label: "Appearance & Layout",
                onClick: () => openApp("settings", { tab: "appearance" }),
              },
              {
                label: "Display & Night Light",
                onClick: () => openApp("settings", { tab: "display" }),
              },
              {
                label: "Sound",
                onClick: () => openApp("settings", { tab: "sound" }),
              },
              {
                label: "App Integrations",
                onClick: () => openApp("settings", { tab: "apps" }),
              },
              {
                label: "About Web Dock",
                onClick: () => openApp("settings", { tab: "system" }),
              },
            ],
          },
          {
            label: "Wallpaper",
            items: [
              { label: "Next Wallpaper", onClick: nextWallpaper },
              {
                label: "Live Aurora Canvas",
                onClick: () => setSettings({ wallpaper: "live:aurora" }),
              },
              {
                label: "Live Particle Mesh",
                onClick: () => setSettings({ wallpaper: "live:mesh" }),
              },
              {
                label: "Sonoma Flow",
                onClick: () => setSettings({ wallpaper: "sonoma" }),
              },
            ],
          },
          { label: "Window", items: winMenu },
          { label: "Help", items: helpMenu },
        ],
        quickActions: [
          {
            label: "Wallpaper",
            accent: true,
            onClick: () => openApp("settings", { tab: "personalization" }),
          },
          {
            label: "Next Wallpaper",
            onClick: nextWallpaper,
          },
          {
            label:
              os.get().settings.theme === "dark" ? "Light Mode" : "Dark Mode",
            onClick: () =>
              setSettings({
                theme: os.get().settings.theme === "dark" ? "light" : "dark",
              }),
          },
        ],
      };

    default:
      return {
        appName,
        menus: [
          {
            label: "File",
            items: [
              { label: "New Finder Window", onClick: () => openApp("files") },
              {
                label: "Connect Computer Folder...",
                onClick: () => openApp("files", { path: HOST_MOUNT }),
              },
              { label: "Open App Store", onClick: () => openApp("appstore") },
              { label: "New Text Document", onClick: () => openApp("notepad") },
              { label: "New Terminal", onClick: () => openApp("terminal") },
            ],
          },
          {
            label: "Quick Launch",
            items: [
              ...STORE_WEB_APPS.slice(0, 4).map((w) => ({
                label: `Open ${w.name}`,
                onClick: () => launchStoreWebApp(w),
              })),
              { separator: true },
              {
                label: "Open YouTube in Dock",
                onClick: () => launchGoogleApp("youtube"),
              },
            ],
          },
          { label: "Window", items: winMenu },
          { label: "Help", items: helpMenu },
        ],
        quickActions: [
          {
            label: "App Store",
            accent: true,
            onClick: () => openApp("appstore"),
          },
          {
            label: "Computer Files",
            onClick: () => openApp("files", { path: HOST_MOUNT }),
          },
          {
            label: "PC / Mac Windows",
            onClick: () => openApp("hostwindows"),
          },
        ],
      };
  }
}
