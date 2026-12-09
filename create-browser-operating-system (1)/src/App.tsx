import { useEffect } from "react";
import Desktop from "./components/Desktop";
import ContextMenu from "./components/ContextMenu";
import Dialogs from "./components/Dialogs";
import Toasts from "./components/Toasts";
import { OSTaskbarPortals } from "./os/osTaskbarBridge";
import {
  BootScreen,
  LockScreen,
  PowerOffScreen,
  ShutdownScreen,
} from "./components/Screens";
import {
  notify,
  openApp,
  os,
  setPanel,
  togglePanel,
  useOS,
  useSettings,
} from "./os/store";
function readableOn(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  return 0.299 * ((n >> 16) & 255) +
    0.587 * ((n >> 8) & 255) +
    0.114 * (n & 255) >
    170
    ? "#232030"
    : "#ffffff";
}
export default function App() {
  const settings = useSettings();
  const session = useOS((s) => s.session);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.dataset.layout = settings.layout;
    root.dataset.transparency = settings.transparency ? "on" : "off";
    root.style.setProperty("--accent", settings.accent);
    root.style.setProperty("--accent-fg", readableOn(settings.accent));
  }, [settings]);
  useEffect(() => {
    const h = () =>
      notify(
        "Storage is full or unavailable",
        "Your latest change could not be saved. Remove some large files or allow browser storage.",
      );
    window.addEventListener("webdock:fs-error", h);
    window.addEventListener("webdock:storage-error", h);
    return () => {
      window.removeEventListener("webdock:fs-error", h);
      window.removeEventListener("webdock:storage-error", h);
    };
  }, []);
  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (hash.startsWith("open=")) {
        const appId = decodeURIComponent(hash.slice(5)).trim();
        if (appId && appId !== "welcome") {
          openApp(appId);
        }
      }
    };
    handleHash();
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (session !== "desktop" || os.get().dialogs.length) return;
      if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") ||
        (e.altKey && e.code === "Space")
      ) {
        e.preventDefault();
        togglePanel("spotlight");
      } else if (e.key === "F3" || (e.ctrlKey && e.key === "ArrowUp")) {
        e.preventDefault();
        togglePanel("overview");
      } else if (e.ctrlKey && e.altKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        openApp("terminal");
      } else if (e.key === "Escape") setPanel(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [session]);
  useEffect(() => {
    const resize = () => {
      const top = 34;
      const bottom = os.get().settings.layout === "mac" ? 84 : 90;
      const height = innerHeight - top - bottom;
      os.set((state) => ({
        windows: state.windows.map((w) => ({
          ...w,
          rect: {
            ...w.rect,
            x: Math.min(
              Math.max(-w.rect.w + 120, w.rect.x),
              Math.max(0, innerWidth - 120),
            ),
            y: Math.min(w.rect.y, Math.max(0, height - 43)),
          },
        })),
      }));
    };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  return (
    <div
      className="fixed inset-0 overflow-hidden bg-black"
      onContextMenu={(e) => {
        if (!(e.target as HTMLElement).closest("input,textarea,.selectable"))
          e.preventDefault();
      }}
    >
      {(session === "desktop" || session === "locked") && (
        <div
          style={{ visibility: session === "locked" ? "hidden" : "visible" }}
        >
          <Desktop />
        </div>
      )}
      {session === "locked" && <LockScreen />}
      {session === "booting" && <BootScreen />}
      {session === "shuttingdown" && <ShutdownScreen />}
      {session === "off" && <PowerOffScreen />}
      <ContextMenu />
      <Dialogs />
      <Toasts />
      <OSTaskbarPortals />
      <div
        className="pointer-events-none fixed inset-0 z-[99999] bg-black"
        style={{ opacity: ((100 - settings.brightness) / 100) * 0.8 }}
      />
      {settings.nightLight && (
        <div
          className="pointer-events-none fixed inset-0 z-[99998] bg-orange-400 mix-blend-multiply"
          style={{ opacity: settings.nightWarmth / 150 }}
        />
      )}
    </div>
  );
}
