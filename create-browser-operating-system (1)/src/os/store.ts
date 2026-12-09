import { createStore, useSelector } from "./createStore";
import { APP_META } from "./appMeta";
import { loadJSON, saveJSON } from "./persist";

export const TASKBAR_H = 48;

/* ---------- types ---------- */
export type Session = "off" | "booting" | "locked" | "desktop" | "shuttingdown";
export type Panel =
  null | "start" | "quick" | "calendar" | "spotlight" | "overview" | "widgets";
export type SnapKind =
  | "left"
  | "right"
  | "tl"
  | "tr"
  | "bl"
  | "br"
  | "wide"
  | "narrow"
  | "third1"
  | "third2"
  | "third3";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WinState {
  id: string;
  pid: number;
  appId: string;
  title: string;
  rect: Rect;
  z: number;
  minimized: boolean;
  maximized: boolean;
  snapped?: SnapKind;
  restore?: Rect;
  props: Record<string, any>;
  openedAt: number;
}

export interface AppProps {
  winId: string;
  props: Record<string, any>;
}

export interface Settings {
  layout: "mac" | "windows";
  wallpaperFit: "cover" | "contain" | "stretch" | "tile";
  wallpaperBlur: number;
  wallpaperDim: number;
  wallpaperTint: string;
  wallpaperTintAmount: number;
  wallpaperSpeed: number;
  wallpaperAccent: string;
  gradientColors: string[];
  gradientAngle: number;
  solidColor: string;
  slideshow: boolean;
  slideshowMinutes: number;
  savedWallpapers: string[];
  dnd: boolean;
  nightWarmth: number;
  terminalTheme: string;
  terminalSize: number;
  craftBase: string;
  craftURLs: Record<string, string>;
  wallpaper: string;
  theme: "dark" | "light";
  accent: string;
  transparency: boolean;
  clock24: boolean;
  volume: number;
  muted: boolean;
  brightness: number;
  nightLight: boolean;
  userName: string;
  wifi: boolean;
  bluetooth: boolean;
}

export interface Toast {
  id: number;
  title: string;
  body?: string;
  appId?: string;
  time?: number;
}

export interface MenuItem {
  label?: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
  separator?: boolean;
  hint?: string;
}

export type DialogReq =
  | {
      id: number;
      kind: "prompt";
      title: string;
      message?: string;
      value: string;
      okLabel?: string;
      resolve: (v: string | null) => void;
    }
  | {
      id: number;
      kind: "choice";
      title: string;
      message: string;
      buttons: {
        label: string;
        value: string;
        variant?: "primary" | "danger" | "default";
      }[];
      resolve: (v: string | null) => void;
    }
  | {
      id: number;
      kind: "file";
      mode: "open" | "save";
      startDir: string;
      name?: string;
      extensions?: string[];
      resolve: (v: string | null) => void;
    };

interface OSState {
  session: Session;
  restarting: boolean;
  windows: WinState[];
  activeId: string | null;
  zTop: number;
  panel: Panel;
  menu: { x: number; y: number; items: MenuItem[] } | null;
  toasts: Toast[];
  notifications: Toast[];
  dialogs: DialogReq[];
  snap: Rect | null;
  settings: Settings;
  recents: string[];
  bootedAt: number;
}

/* ---------- persistence ---------- */
const SETTINGS_KEY = "webdock.settings.v2";
const RECENT_KEY = "webdock.recents.v2";

export const defaultSettings: Settings = {
  layout: "mac",
  wallpaperFit: "cover",
  wallpaperBlur: 0,
  wallpaperDim: 8,
  wallpaperTint: "#0b3d3a",
  wallpaperTintAmount: 0,
  wallpaperSpeed: 1,
  wallpaperAccent: "#78d6c8",
  gradientColors: ["#9ed9cf", "#1a6b63", "#0b3d3a"],
  gradientAngle: 135,
  solidColor: "#15201f",
  slideshow: false,
  slideshowMinutes: 5,
  savedWallpapers: ["sonoma", "sequoia", "bloom", "dusk"],
  dnd: false,
  nightWarmth: 25,
  terminalTheme: "mac",
  terminalSize: 13,
  craftBase: "https://artcraftsuite.org/app",
  craftURLs: {},
  wallpaper: "sonoma",
  theme: "light",
  accent: "#1a6b63",
  transparency: true,
  clock24: false,
  volume: 60,
  muted: false,
  brightness: 100,
  nightLight: false,
  userName: "Alex",
  wifi: true,
  bluetooth: false,
};

function loadSettings(): Settings {
  try {
    return {
      ...defaultSettings,
      ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"),
    };
  } catch {
    return { ...defaultSettings };
  }
}
function loadRecents(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
  } catch {
    return [];
  }
}

export const os = createStore<OSState>({
  session: "desktop",
  restarting: false,
  windows: [],
  activeId: null,
  zTop: 10,
  panel: null,
  menu: null,
  toasts: [],
  notifications: loadJSON<Toast[]>("notifications", []),
  dialogs: [],
  snap: null,
  settings: loadSettings(),
  recents: loadRecents(),
  bootedAt: Date.now(),
});

export const useOS = <S>(sel: (s: OSState) => S) => useSelector(os, sel);
export const useSettings = () => useOS((s) => s.settings);

/* ---------- settings ---------- */
export function setSettings(patch: Partial<Settings>) {
  const settings = { ...os.get().settings, ...patch };
  os.set({ settings });
  saveJSON("settings.v2", settings);
}
export function resetSettings() {
  setSettings({ ...defaultSettings });
}

export function addRecent(path: string) {
  const recents = [path, ...os.get().recents.filter((p) => p !== path)].slice(
    0,
    8,
  );
  os.set({ recents });
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recents));
  } catch {
    /* ignore */
  }
}

/* ---------- geometry ---------- */
export function areaSize() {
  return {
    w: window.innerWidth,
    h: window.innerHeight - (os.get().settings.layout === "mac" ? 118 : 90),
  };
}
export const topInset = () => 34;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* ---------- window manager ---------- */
let winCounter = 0;
const guards = new Map<string, () => Promise<boolean> | boolean>();

/** Apps can register a guard that can veto closing (e.g. unsaved changes). */
export function registerCloseGuard(
  id: string,
  fn: () => Promise<boolean> | boolean,
) {
  guards.set(id, fn);
  return () => {
    guards.delete(id);
  };
}

export function openApp(
  appId: string,
  props: Record<string, any> = {},
): string | null {
  const meta = APP_META[appId];
  if (!meta) return null;
  const s = os.get();
  if (meta.singleton) {
    const ex = s.windows.find((w) => w.appId === appId);
    if (ex) {
      os.set({
        windows: s.windows.map((w) =>
          w.id === ex.id
            ? { ...w, props: { ...w.props, ...props }, minimized: false }
            : w,
        ),
        panel: null,
      });
      focusWindow(ex.id);
      return ex.id;
    }
  }
  const area = areaSize();
  const small = area.w < 720;
  const w = Math.min(meta.w, area.w - 16);
  const h = Math.min(meta.h, area.h - 16);
  const n = s.windows.filter((x) => !x.maximized).length % 7;
  const x =
    props.initialRect?.x ??
    clamp((area.w - w) / 2 + n * 24 - 38, 8, Math.max(8, area.w - w - 8));
  const y =
    props.initialRect?.y ??
    clamp((area.h - h) / 2 + n * 22, 20, Math.max(20, area.h - h - 8));
  const id = `w${++winCounter}`;
  const rect = {
    x,
    y,
    w: props.initialRect?.w ?? w,
    h: props.initialRect?.h ?? h,
  };
  const win: WinState = {
    id,
    pid: 1000 + winCounter * 37,
    appId,
    title: meta.name,
    rect,
    z: s.zTop + 1,
    minimized: false,
    maximized: small,
    restore: small ? rect : undefined,
    props,
    openedAt: Date.now(),
  };
  os.set({
    windows: [...s.windows, win],
    activeId: id,
    zTop: s.zTop + 1,
    panel: null,
    menu: null,
  });
  if (!props.initialRect) {
    window.dispatchEvent(
      new CustomEvent("webdock:window-opened", { detail: win }),
    );
  }
  return id;
}

const patchWin = (id: string, patch: Partial<WinState>) =>
  os.set((s) => ({
    windows: s.windows.map((w) => (w.id === id ? { ...w, ...patch } : w)),
  }));

export function focusWindow(id: string) {
  const s = os.get();
  const win = s.windows.find((w) => w.id === id);
  if (!win) return;
  if (s.activeId === id && !win.minimized && win.z === s.zTop) return;
  os.set({
    windows: s.windows.map((w) =>
      w.id === id ? { ...w, z: s.zTop + 1, minimized: false } : w,
    ),
    activeId: id,
    zTop: s.zTop + 1,
  });
}

function nextActive(excluding: string) {
  const s = os.get();
  const cands = s.windows
    .filter((w) => w.id !== excluding && !w.minimized)
    .sort((a, b) => b.z - a.z);
  return cands[0]?.id ?? null;
}

export function forceClose(id: string) {
  guards.delete(id);
  const s = os.get();
  const activeId = s.activeId === id ? nextActive(id) : s.activeId;
  os.set({ windows: s.windows.filter((w) => w.id !== id), activeId });
}

export async function closeWindow(id: string) {
  const g = guards.get(id);
  if (g) {
    const ok = await g();
    if (!ok) return;
  }
  forceClose(id);
}

export function minimizeWindow(id: string) {
  const s = os.get();
  os.set({
    windows: s.windows.map((w) =>
      w.id === id ? { ...w, minimized: true } : w,
    ),
    activeId: s.activeId === id ? nextActive(id) : s.activeId,
  });
}

export function taskbarToggle(id: string) {
  const s = os.get();
  const w = s.windows.find((x) => x.id === id);
  if (!w) return;
  if (w.minimized || s.activeId !== id) focusWindow(id);
  else minimizeWindow(id);
}

export function showDesktop() {
  const s = os.get();
  const anyVisible = s.windows.some((w) => !w.minimized);
  os.set({
    windows: s.windows.map((w) => ({ ...w, minimized: anyVisible })),
    activeId: anyVisible
      ? null
      : ([...s.windows].sort((a, b) => b.z - a.z)[0]?.id ?? null),
    panel: null,
  });
}

export function toggleMaximize(id: string) {
  const w = os.get().windows.find((x) => x.id === id);
  if (!w) return;
  if (w.maximized || w.snapped) {
    patchWin(id, {
      maximized: false,
      snapped: undefined,
      rect: w.restore ?? w.rect,
      restore: undefined,
    });
  } else {
    patchWin(id, { maximized: true, restore: w.rect });
  }
  focusWindow(id);
}

export function setWindowRect(id: string, rect: Rect) {
  patchWin(id, {
    rect,
    maximized: false,
    snapped: undefined,
    restore: undefined,
  });
}

export function snapRect(kind: SnapKind): Rect {
  const a = areaSize();
  if (kind === "wide") return { x: 0, y: 0, w: a.w * 0.7, h: a.h };
  if (kind === "narrow") return { x: a.w * 0.7, y: 0, w: a.w * 0.3, h: a.h };
  if (kind.startsWith("third"))
    return {
      x: ((Number(kind.slice(-1)) - 1) * a.w) / 3,
      y: 0,
      w: a.w / 3,
      h: a.h,
    };
  const corner = ["tl", "tr", "bl", "br"].includes(kind);
  return {
    x: ["right", "tr", "br"].includes(kind) ? a.w / 2 : 0,
    y: kind.startsWith("b") ? a.h / 2 : 0,
    w: a.w / 2,
    h: corner ? a.h / 2 : a.h,
  };
}

export function snapWindow(id: string, kind: "max" | SnapKind, restore: Rect) {
  if (kind === "max")
    patchWin(id, { maximized: true, snapped: undefined, restore });
  else
    patchWin(id, {
      maximized: false,
      snapped: kind,
      rect: snapRect(kind),
      restore,
    });
}

export function setWindowTitle(id: string, title: string) {
  const w = os.get().windows.find((x) => x.id === id);
  if (w && w.title !== title) patchWin(id, { title });
}

export function setSnapPreview(r: Rect | null) {
  const cur = os.get().snap;
  if (cur === r) return;
  if (
    cur &&
    r &&
    cur.x === r.x &&
    cur.y === r.y &&
    cur.w === r.w &&
    cur.h === r.h
  )
    return;
  os.set({ snap: r });
}

/* ---------- panels & menus ---------- */
export function setPanel(panel: Panel) {
  os.set({ panel, menu: null });
}
export function togglePanel(panel: Exclude<Panel, null>) {
  setPanel(os.get().panel === panel ? null : panel);
}
export function showMenu(x: number, y: number, items: MenuItem[]) {
  os.set({ menu: { x, y, items } });
}
export function hideMenu() {
  if (os.get().menu) os.set({ menu: null });
}

/* ---------- notifications ---------- */
let toastId = 0;
export function notify(title: string, body?: string, appId?: string) {
  const id = ++toastId;
  const entry = { id, title, body, appId, time: Date.now() };
  const notifications = [entry, ...os.get().notifications].slice(0, 40);
  saveJSON("notifications", notifications);
  os.set((s) => ({
    notifications,
    toasts: s.settings.dnd ? s.toasts : [...s.toasts.slice(-3), entry],
  }));
  window.setTimeout(() => dismissToast(id), 5200);
}
export function dismissToast(id: number) {
  os.set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
}

/* ---------- dialogs ---------- */
let dialogId = 0;
function pushDialog<T>(
  make: (id: number, resolve: (v: T) => void) => DialogReq,
): Promise<T> {
  return new Promise<T>((resolve) => {
    const id = ++dialogId;
    const req = make(id, resolve);
    os.set((s) => ({ dialogs: [...s.dialogs, req] }));
  });
}
export function resolveDialog(id: number, value: string | null) {
  const d = os.get().dialogs.find((x) => x.id === id);
  if (!d) return;
  os.set((s) => ({ dialogs: s.dialogs.filter((x) => x.id !== id) }));
  d.resolve(value);
}

export const ask = {
  prompt: (title: string, value = "", message?: string, okLabel?: string) =>
    pushDialog<string | null>((id, resolve) => ({
      id,
      kind: "prompt",
      title,
      value,
      message,
      okLabel,
      resolve,
    })),
  confirm: async (
    title: string,
    message: string,
    okLabel = "OK",
    danger = false,
  ) => {
    const r = await pushDialog<string | null>((id, resolve) => ({
      id,
      kind: "choice",
      title,
      message,
      buttons: [
        { label: "Cancel", value: "cancel" },
        { label: okLabel, value: "ok", variant: danger ? "danger" : "primary" },
      ],
      resolve,
    }));
    return r === "ok";
  },
  alert: (title: string, message: string) =>
    pushDialog<string | null>((id, resolve) => ({
      id,
      kind: "choice",
      title,
      message,
      buttons: [{ label: "OK", value: "ok", variant: "primary" }],
      resolve,
    })),
  choice: (
    title: string,
    message: string,
    buttons: {
      label: string;
      value: string;
      variant?: "primary" | "danger" | "default";
    }[],
  ) =>
    pushDialog<string | null>((id, resolve) => ({
      id,
      kind: "choice",
      title,
      message,
      buttons,
      resolve,
    })),
  pickFile: (
    mode: "open" | "save",
    startDir: string,
    name?: string,
    extensions?: string[],
  ) =>
    pushDialog<string | null>((id, resolve) => ({
      id,
      kind: "file",
      mode,
      startDir,
      name,
      extensions,
      resolve,
    })),
};

/* ---------- power / session ---------- */
export function finishBoot() {
  os.set({ session: "locked", bootedAt: Date.now() });
}
export function signIn() {
  os.set({ session: "desktop", panel: null });
  notify(
    `Welcome, ${os.get().settings.userName}`,
    "Your Web Dock workspace is ready.",
  );
}
export function powerOn() {
  os.set({ session: "booting", restarting: false });
}
export type PowerKind = "shutdown" | "restart" | "lock" | "signout";
export async function powerAction(kind: PowerKind) {
  if (kind === "lock") {
    os.set({ session: "locked", panel: null, menu: null });
    return;
  }
  for (const guard of guards.values()) {
    if (!(await guard())) return;
  }
  guards.clear();
  if (kind === "signout") {
    os.set({
      session: "locked",
      panel: null,
      menu: null,
      windows: [],
      activeId: null,
    });
    return;
  }
  os.set({
    session: "shuttingdown",
    restarting: kind === "restart",
    panel: null,
    menu: null,
    windows: [],
    activeId: null,
    toasts: [],
  });
  window.setTimeout(() => {
    os.set({ session: kind === "restart" ? "booting" : "off" });
  }, 1700);
}
