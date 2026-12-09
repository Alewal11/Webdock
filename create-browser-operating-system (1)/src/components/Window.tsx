import { memo, useRef, useState } from "react";
import {
  Copy,
  Minus,
  MonitorUp,
  Square,
  X,
  Maximize2,
  ArrowDownLeft,
} from "lucide-react";
import { APP_META } from "../os/appMeta";
import { APP_COMPONENTS } from "../apps";
import {
  areaSize,
  closeWindow,
  focusWindow,
  minimizeWindow,
  setSnapPreview,
  setWindowRect,
  snapRect,
  snapWindow,
  toggleMaximize,
  topInset,
  useOS,
  useSettings,
  type Rect,
  type WinState,
  type SnapKind,
} from "../os/store";
import { AppIcon } from "../os/icons";
import {
  popOutWindowToOSTaskbar,
  returnWindowFromOSTaskbar,
  useDetachedWindows,
} from "../os/osTaskbarBridge";
const AppHost = memo(
  function AppHost({ win }: { win: WinState }) {
    const C = APP_COMPONENTS[win.appId];
    return C ? <C winId={win.id} props={win.props} /> : null;
  },
  (a, b) => a.win.id === b.win.id && a.win.props === b.win.props,
);
const HANDLES = [
  ["n", "-top-1 left-3 right-3 h-2 cursor-ns-resize"],
  ["s", "-bottom-1 left-3 right-3 h-2 cursor-ns-resize"],
  ["w", "-left-1 top-3 bottom-3 w-2 cursor-ew-resize"],
  ["e", "-right-1 top-3 bottom-3 w-2 cursor-ew-resize"],
  ["nw", "-top-1 -left-1 size-4 cursor-nwse-resize"],
  ["ne", "-top-1 -right-1 size-4 cursor-nesw-resize"],
  ["sw", "-bottom-1 -left-1 size-4 cursor-nesw-resize"],
  ["se", "-bottom-1 -right-1 size-4 cursor-nwse-resize"],
];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export default memo(function Window({ win }: { win: WinState }) {
  const meta = APP_META[win.appId];
  const active = useOS((s) => s.activeId === win.id);
  const { layout } = useSettings();
  const detached = useDetachedWindows();
  const isDetachedToOS = Boolean(
    detached[win.id] &&
      detached[win.id].mode === "portal" &&
      !detached[win.id].extWin.closed,
  );
  const [live, setLive] = useState<Rect | null>(null);
  const [chooser, setChooser] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const docked = win.maximized || !!win.snapped;
  const showMax = win.maximized && !live;
  const r = live ?? win.rect;
  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    focusWindow(win.id);
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const a = areaSize(),
      sx = e.clientX,
      sy = e.clientY;
    let base = win.rect;
    if (docked) {
      const prev = win.restore ?? win.rect;
      base = { ...prev, x: sx - prev.w * (sx / a.w), y: 0 };
    }
    let moved = false,
      last = base;
    let kind: "max" | SnapKind | null = null;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx,
        dy = ev.clientY - sy;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      moved = true;
      last = {
        ...base,
        x: clamp(base.x + dx, -base.w + 120, a.w - 120),
        y: clamp(base.y + dy, 0, a.h - 35),
      };
      setLive(last);
      const y = ev.clientY - topInset();
      const l = ev.clientX < 22,
        rr = ev.clientX > a.w - 22,
        top = y < 25,
        bottom = y > a.h - 25;
      kind =
        l && top
          ? "tl"
          : rr && top
            ? "tr"
            : l && bottom
              ? "bl"
              : rr && bottom
                ? "br"
                : top
                  ? "max"
                  : l
                    ? "left"
                    : rr
                      ? "right"
                      : null;
      setSnapPreview(
        kind
          ? kind === "max"
            ? { x: 0, y: 0, w: a.w, h: a.h }
            : snapRect(kind)
          : null,
      );
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      setSnapPreview(null);
      if (moved) {
        if (kind) snapWindow(win.id, kind, win.restore ?? win.rect);
        else setWindowRect(win.id, last);
      }
      setLive(null);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };
  const resize = (dir: string) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    focusWindow(win.id);
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const sx = e.clientX,
      sy = e.clientY,
      r0 = win.rect;
    let last = r0;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx,
        dy = ev.clientY - sy;
      let { x, y, w, h } = r0;
      const mw = Math.min(meta.minW ?? 300, innerWidth - 10),
        mh = meta.minH ?? 220;
      if (dir.includes("e")) w = Math.max(mw, r0.w + dx);
      if (dir.includes("s")) h = Math.max(mh, r0.h + dy);
      if (dir.includes("w")) {
        w = Math.max(mw, r0.w - dx);
        x = r0.x + r0.w - w;
      }
      if (dir.includes("n")) {
        h = Math.max(mh, r0.h - dy);
        y = r0.y + r0.h - h;
      }
      if (y < 0) {
        h += y;
        y = 0;
      }
      last = { x, y, w, h };
      setLive(last);
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      setWindowRect(win.id, last);
      setLive(null);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };
  const hover = () => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setChooser(true), 450);
  };
  const leave = () => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setChooser(false), 250);
  };
  const snap = (kind: SnapKind) => {
    snapWindow(win.id, kind, win.restore ?? win.rect);
    focusWindow(win.id);
    setChooser(false);
  };
  const maxButton = (
    <button
      aria-label="Maximize"
      title="Maximize / Snap layouts"
      className="max"
      onMouseEnter={hover}
      onMouseLeave={leave}
      onClick={() => toggleMaximize(win.id)}
    >
      {layout === "mac" ? (
        <Maximize2 size={8} />
      ) : win.maximized ? (
        <Copy size={12} />
      ) : (
        <Square size={12} />
      )}
    </button>
  );
  return (
    <div
      data-window={win.appId}
      data-window-id={win.id}
      className="window-frame"
      style={{
        left: showMax ? 0 : r.x,
        top: showMax ? 0 : r.y,
        width: showMax ? "100%" : r.w,
        height: showMax ? "100%" : r.h,
        zIndex: win.z,
        opacity: win.minimized ? 0 : active ? 1 : 0.97,
        transform: win.minimized ? "translateY(100px) scale(.82)" : "none",
        visibility: win.minimized ? "hidden" : "visible",
        pointerEvents: win.minimized ? "none" : "auto",
        transition: live
          ? "none"
          : "left .23s,top .23s,width .23s,height .23s,transform .23s,opacity .2s",
      }}
      onPointerDownCapture={() => !active && focusWindow(win.id)}
    >
      <div
        className="window-inner animate-pop"
        style={showMax ? { borderRadius: 0 } : undefined}
      >
        <div
          className="window-titlebar"
          onPointerDown={drag}
          onDoubleClick={(e) => {
            if (!(e.target as HTMLElement).closest("button"))
              toggleMaximize(win.id);
          }}
        >
          {layout === "mac" ? (
            <div className="traffic">
              <button
                aria-label="Close"
                className="close"
                onClick={() => void closeWindow(win.id)}
              >
                <X size={8} />
              </button>
              <button
                aria-label="Minimize"
                className="min"
                onClick={() => minimizeWindow(win.id)}
              >
                <Minus size={8} />
              </button>
              {maxButton}
            </div>
          ) : (
            <AppIcon appId={win.appId} size={18} />
          )}
          <div className="window-title">{win.title}</div>
          {layout === "mac" && (
            <div className="ml-auto flex items-center gap-2">
              {win.appId === "welcome" && (
                <span className="hidden text-[9px] tracking-widest text-muted/65 sm:inline">
                  YOUR DESKTOP, ANYWHERE
                </span>
              )}
              <button
                aria-label="Show in PC Taskbar or Mac Dock"
                title="Open as a standalone window in your PC Taskbar / Mac Dock"
                className="wd-iconbtn !size-6"
                onClick={() => popOutWindowToOSTaskbar(win)}
              >
                <MonitorUp size={13} />
              </button>
            </div>
          )}
          {layout === "windows" && (
            <div className="win-controls">
              <button
                aria-label="Show in PC Taskbar or Mac Dock"
                title="Open as a standalone window in your PC Taskbar / Mac Dock"
                onClick={() => popOutWindowToOSTaskbar(win)}
              >
                <MonitorUp size={14} />
              </button>
              <button
                aria-label="Minimize"
                onClick={() => minimizeWindow(win.id)}
              >
                <Minus size={15} />
              </button>
              {maxButton}
              <button
                aria-label="Close"
                className="close"
                onClick={() => void closeWindow(win.id)}
              >
                <X size={16} />
              </button>
            </div>
          )}
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden">
          {isDetachedToOS ? (
            <div className="grid h-full place-items-center bg-surface p-6 text-center">
              <div className="max-w-sm">
                <div className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-accent/15 text-accent">
                  <MonitorUp size={28} />
                </div>
                <h3 className="text-base font-semibold text-fg">
                  Running in your PC Taskbar / Mac Dock
                </h3>
                <p className="mt-1.5 text-[12px] text-muted">
                  “{win.title}” is currently active in its own standalone OS window.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <button
                    className="wd-primary"
                    onClick={() => detached[win.id]?.extWin.focus()}
                  >
                    Focus OS Window
                  </button>
                  <button
                    className="wd-secondary"
                    onClick={() => returnWindowFromOSTaskbar(win.id)}
                  >
                    <ArrowDownLeft size={13} /> Dock Back Here
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <AppHost win={win} />
          )}
          {!active &&
            !isDetachedToOS &&
            ["browser", "webapp"].includes(win.appId) && (
              <div className="absolute inset-0" />
            )}
        </div>
      </div>
      {chooser && (
        <div
          className="snap-chooser animate-pop"
          style={
            layout === "mac"
              ? { left: 40, top: 34 }
              : { left: "auto", right: 0 }
          }
          onMouseEnter={() => clearTimeout(timer.current)}
          onMouseLeave={() => setChooser(false)}
        >
          {[
            { kinds: ["left", "right"], cols: "1fr 1fr" },
            { kinds: ["wide", "narrow"], cols: "7fr 3fr" },
            { kinds: ["third1", "third2", "third3"], cols: "1fr 1fr 1fr" },
            { kinds: ["tl", "tr", "bl", "br"], cols: "1fr 1fr" },
          ].map((l, i) => (
            <div
              key={i}
              className="snap-layout"
              style={{ gridTemplateColumns: l.cols }}
            >
              {l.kinds.map((k) => (
                <button
                  key={k}
                  aria-label={`Snap ${k}`}
                  onClick={() => snap(k as SnapKind)}
                />
              ))}
            </div>
          ))}
        </div>
      )}
      {!showMax &&
        HANDLES.map(([dir, cls]) => (
          <div
            key={dir}
            className={`absolute z-10 touch-none ${cls}`}
            onPointerDown={resize(dir)}
          />
        ))}
    </div>
  );
});
