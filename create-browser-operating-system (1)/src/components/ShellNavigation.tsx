import { useEffect, useRef, useState } from "react";
import {
  AppWindow,
  Battery,
  Bell,
  Bluetooth,
  ChevronLeft,
  ChevronRight,
  Command,
  Download,
  Globe,
  Grid2X2,
  Lock,
  Maximize,
  Moon,
  Plus,
  Power,
  Search,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { APP_LIST, APP_META, PINNED_TASKBAR } from "../os/appMeta";
import {
  ask,
  closeWindow,
  focusWindow,
  openApp,
  os,
  powerAction,
  setPanel,
  setSettings,
  showDesktop,
  showMenu,
  taskbarToggle,
  togglePanel,
  useOS,
  useSettings,
} from "../os/store";
import { AppIcon, DockMark, FileIcon } from "../os/icons";
import { HOME, searchFiles, useFS } from "../os/fs";
import { useBattery, useNow } from "./Taskbar";
import { openPath } from "../os/open";
import { AddAppButton, launchCraft } from "../apps/ArtCraft";
import {
  CRAFT_APPS,
  GOOGLE_APPS,
  launchGoogleApp,
  launchStoreWebApp,
  STORE_WEB_APPS,
} from "../os/catalog";
import { saveJSON, usePersistent } from "../os/persist";
import { calculate } from "../os/math";
import WindowThumbnail from "./WindowThumbnail";
import {
  downloadOSTaskbarShortcut,
  MonitorUp,
  popOutWindowToOSTaskbar,
  setAutoMirrorOSTaskbar,
  syncAllRunningAppsToOSTaskbar,
  useAutoMirrorOSTaskbar,
  useDetachedWindows,
} from "../os/osTaskbarBridge";
import { getAppTopBarConfig } from "../os/appCommands";
import { minimizeWindow, toggleMaximize } from "../os/store";

interface TopBarCustomItem {
  id: string;
  label: string;
  target: string;
  kind: "app" | "cmd" | "url";
}

const DEFAULT_CUSTOM_TOPBAR: TopBarCustomItem[] = [];

export function MenuBar() {
  const s = useSettings();
  const now = useNow();
  const battery = useBattery();
  const windows = useOS((v) => v.windows);
  const activeId = useOS((v) => v.activeId);
  const autoMirror = useAutoMirrorOSTaskbar();
  const detached = useDetachedWindows();
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [showQuickActions, setShowQuickActions] = usePersistent(
    "topbar.quickactions",
    true,
  );
  const [showOSTaskbarPill, setShowOSTaskbarPill] = usePersistent(
    "topbar.ostaskbar",
    true,
  );
  const [customItems, setCustomItems] = usePersistent<TopBarCustomItem[]>(
    "topbar.customitems",
    DEFAULT_CUSTOM_TOPBAR,
  );
  const [newLabel, setNewLabel] = useState("");
  const [newTarget, setNewTarget] = useState("terminal");
  const [newKind, setNewKind] = useState<"app" | "cmd" | "url">("app");

  useEffect(() => {
    const openCust = () => setShowCustomizer(true);
    window.addEventListener("webdock:customize-topbar", openCust);
    return () =>
      window.removeEventListener("webdock:customize-topbar", openCust);
  }, []);

  const activeWin =
    windows.find((w) => w.id === activeId && !w.minimized) ||
    [...windows].filter((w) => !w.minimized).sort((a, b) => b.z - a.z)[0];

  const topBarConfig = getAppTopBarConfig(activeWin);
  const activeAppId = activeWin?.appId || "files";

  const openBrandMenu = (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    showMenu(r.left, 38, [
      {
        label: "About Web Dock",
        onClick: () => openApp("settings", { tab: "system" }),
      },
      {
        label: "System Settings...",
        onClick: () => openApp("settings"),
      },
      {
        label: "App Store...",
        onClick: () => openApp("appstore"),
      },
      {
        label: "Customize Top Bar...",
        onClick: () => setShowCustomizer(true),
      },
      { separator: true },
      {
        label: `Auto-Mirror Running Apps to OS Dock/Taskbar: ${autoMirror ? "ON" : "OFF"}`,
        onClick: () => setAutoMirrorOSTaskbar(!autoMirror),
      },
      {
        label: "Mirror All Running Apps to OS Dock/Taskbar Now",
        disabled: !windows.length,
        onClick: () => syncAllRunningAppsToOSTaskbar("companion"),
      },
      { separator: true },
      { label: "Lock Screen", onClick: () => void powerAction("lock") },
      { label: "Restart...", onClick: () => void powerAction("restart") },
      {
        label: "Shut Down...",
        danger: true,
        onClick: () => void powerAction("shutdown"),
      },
    ]);
  };

  const openActiveAppMenu = (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const sameAppWins = windows.filter((w) => w.appId === activeAppId);
    showMenu(r.left, 38, [
      {
        label: `About ${topBarConfig.appName}`,
        onClick: () =>
          void ask.alert(
            topBarConfig.appName,
            `${topBarConfig.appName} is running in Web Dock.\nActive window title: ${activeWin?.title || topBarConfig.appName}\nOS Dock/Taskbar identity is automatically synced to this app.`,
          ),
      },
      { separator: true },
      {
        label: `New ${topBarConfig.appName} Window`,
        onClick: () => openApp(activeAppId),
      },
      {
        label: `Show ${topBarConfig.appName} in PC Taskbar / Mac Dock`,
        disabled: !activeWin,
        onClick: () => activeWin && popOutWindowToOSTaskbar(activeWin, "portal"),
      },
      {
        label: `Mirror ${topBarConfig.appName} in OS Dock (Keep in Web Dock)`,
        disabled: !activeWin,
        onClick: () =>
          activeWin && popOutWindowToOSTaskbar(activeWin, "companion"),
      },
      { separator: true },
      {
        label: `Minimize ${topBarConfig.appName}`,
        disabled: !activeWin,
        onClick: () => activeWin && minimizeWindow(activeWin.id),
      },
      {
        label: `Maximize / Zoom ${topBarConfig.appName}`,
        disabled: !activeWin,
        onClick: () => activeWin && toggleMaximize(activeWin.id),
      },
      {
        label: "Hide Others",
        disabled: windows.length <= 1,
        onClick: () =>
          os.set((st) => ({
            windows: st.windows.map((w) =>
              w.id === activeWin?.id ? w : { ...w, minimized: true },
            ),
          })),
      },
      { separator: true },
      {
        label: `Quit ${topBarConfig.appName}`,
        danger: true,
        disabled: !sameAppWins.length,
        onClick: () => sameAppWins.forEach((w) => void closeWindow(w.id)),
      },
    ]);
  };

  const openOSTaskbarMenu = (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    showMenu(r.left - 80, 38, [
      {
        label: `Active OS Taskbar Identity: ${topBarConfig.appName}`,
        disabled: true,
      },
      { separator: true },
      {
        label: `Pop Out ${topBarConfig.appName} to OS Taskbar / Mac Dock`,
        disabled: !activeWin,
        onClick: () => activeWin && popOutWindowToOSTaskbar(activeWin, "portal"),
      },
      {
        label: `Mirror ${topBarConfig.appName} in OS Taskbar (Companion)`,
        disabled: !activeWin,
        onClick: () =>
          activeWin && popOutWindowToOSTaskbar(activeWin, "companion"),
      },
      {
        label: `Mirror All Running Apps (${windows.length}) to OS Taskbar`,
        disabled: !windows.length,
        onClick: () => syncAllRunningAppsToOSTaskbar("companion"),
      },
      {
        label: `Auto-Mirror New Apps to OS Taskbar: ${autoMirror ? "ON ✓" : "OFF"}`,
        onClick: () => setAutoMirrorOSTaskbar(!autoMirror),
      },
      { separator: true },
      {
        label: `Download ${topBarConfig.appName} OS Shortcut (${s.layout === "windows" ? ".url" : ".webloc"})`,
        onClick: () =>
          downloadOSTaskbarShortcut(
            topBarConfig.appName,
            window.location.href,
            s.layout === "windows" ? "windows" : "mac",
          ),
      },
    ]);
  };

  const runCustomItem = (item: TopBarCustomItem) => {
    if (item.kind === "app") openApp(item.target);
    else if (item.kind === "cmd")
      openApp("terminal", { command: item.target });
    else openApp("webapp", { title: item.label, url: item.target });
  };

  return (
    <>
      <header className="menubar fixed inset-x-0 top-0 z-[9500] flex items-center text-[11px]">
        <button className="menu-brand" onClick={openBrandMenu}>
          <DockMark size={18} />
          <span>Web Dock</span>
        </button>

        {/* Active Application Menu Button */}
        <button
          data-testid="menubar-active-app"
          onClick={openActiveAppMenu}
          title={`Active application: ${topBarConfig.appName} (click for app options)`}
          className="menu-active flex items-center gap-1.5 rounded px-2.5 font-semibold text-white hover:bg-white/20"
        >
          <AppIcon appId={activeAppId} size={15} />
          <span className="max-w-36 truncate">{topBarConfig.appName}</span>
        </button>

        {/* App-Specific Dropdown Menus */}
        <div
          data-testid="menubar-app-menus"
          className="flex items-center"
        >
          {topBarConfig.menus.map((m) => (
            <button
              key={m.label}
              className="menu-link"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                showMenu(r.left, 38, m.items);
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* App-Specific Inline Quick Actions */}
        {showQuickActions && topBarConfig.quickActions.length > 0 && (
          <div
            data-testid="menubar-quick-actions"
            className="ml-2 hidden items-center gap-1 border-l border-white/15 pl-2.5 lg:flex"
          >
            {topBarConfig.quickActions.map((qa) => (
              <button
                key={qa.label}
                onClick={qa.onClick}
                className={` !h-6 rounded-full px-2.5 text-[10px] font-medium transition-colors ${
                  qa.accent
                    ? "bg-white/25 text-white hover:bg-white/35"
                    : "bg-white/10 text-white/90 hover:bg-white/20"
                }`}
              >
                {qa.label}
              </button>
            ))}
          </div>
        )}

        {/* User Custom Pinned Top Bar Items */}
        {customItems.length > 0 && (
          <div className="ml-1.5 hidden items-center gap-1 border-l border-white/15 pl-2 md:flex">
            {customItems.map((ci) => (
              <button
                key={ci.id}
                onClick={() => runCustomItem(ci)}
                className="!h-6 rounded-full bg-accent/35 px-2.5 text-[10px] font-medium text-white hover:bg-accent/55"
              >
                {ci.label}
              </button>
            ))}
          </div>
        )}

        <button
          onClick={() => setShowCustomizer((v) => !v)}
          title="Customize Top Bar items"
          className="ml-1 hidden !h-6 items-center gap-1 rounded-full bg-white/10 px-2 text-[9px] text-white/75 hover:bg-white/20 hover:text-white xl:flex"
        >
          <Plus size={10} /> Customize
        </button>

        <div className="flex-1" />

        {/* Live Host Computer Dock / Taskbar Bridge Status Pill */}
        {showOSTaskbarPill && (
          <button
            data-testid="os-taskbar-sync-btn"
            onClick={openOSTaskbarMenu}
            title="Show running apps in your actual PC Taskbar / Mac Dock"
            className="mr-1.5 hidden !h-6 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 text-[10px] text-white hover:bg-white/20 sm:flex"
          >
            <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
            <MonitorUp size={12} />
            <span className="max-w-28 truncate">
              OS Dock: {topBarConfig.appName}
              {Object.keys(detached).length > 0
                ? ` (${Object.keys(detached).length})`
                : ""}
            </span>
          </button>
        )}

        {s.dnd && <Moon size={12} className="mr-2" />}
        <button
          className="flex items-center gap-1.5"
          title="Battery status"
          onClick={() => setPanel("quick")}
        >
          {battery && (
            <span className="hidden text-[10px] sm:inline">
              {Math.round(battery.level * 100)}%
            </span>
          )}
          <Battery size={17} />
        </button>
        <button title="Wi-Fi status" onClick={() => togglePanel("quick")}>
          {s.wifi ? <Wifi size={14} /> : <WifiOff size={14} />}
        </button>
        <button
          title="Spotlight (Ctrl+K)"
          onClick={() => togglePanel("spotlight")}
        >
          <Search size={14} />
        </button>
        <button title="Control Center" onClick={() => togglePanel("quick")}>
          <SlidersHorizontal size={15} />
        </button>
        <button
          title="Notification Center"
          className="mr-2 whitespace-nowrap text-[11px]"
          onClick={() => togglePanel("calendar")}
        >
          {now.toLocaleDateString([], {
            weekday: "short",
            month: "short",
            day: "numeric",
          })}
          <span className="ml-3">
            {now.toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
              hour12: !s.clock24,
            })}
          </span>
        </button>
      </header>

      {showCustomizer && (
        <div
          className="fixed inset-0 z-[9850] grid place-items-center bg-black/35 p-4 backdrop-blur-xs"
          onClick={(e) =>
            e.target === e.currentTarget && setShowCustomizer(false)
          }
        >
          <div className="glass-strong animate-pop w-full max-w-md rounded-2xl border border-line p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h2 className="text-[14px] font-semibold text-fg">
                  Customize Top Bar & OS Dock Sync
                </h2>
                <p className="text-[11px] text-muted">
                  Active app ({topBarConfig.appName}) menus & quick actions update automatically.
                </p>
              </div>
              <button
                onClick={() => setShowCustomizer(false)}
                className="wd-iconbtn"
              >
                <X size={15} />
              </button>
            </div>

            <div className="my-4 space-y-3 text-[12px]">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium">App-Specific Quick Actions</div>
                  <div className="text-[10px] text-muted">
                    Show contextual action buttons for the focused app in the top bar
                  </div>
                </div>
                <Toggle
                  on={showQuickActions}
                  onChange={setShowQuickActions}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium">OS Dock / Taskbar Status Pill</div>
                  <div className="text-[10px] text-muted">
                    Show live computer Dock/Taskbar sync button in the top bar
                  </div>
                </div>
                <Toggle
                  on={showOSTaskbarPill}
                  onChange={setShowOSTaskbarPill}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium">
                    Auto-Show Running Apps in Computer Dock / Taskbar
                  </div>
                  <div className="text-[10px] text-muted">
                    Automatically mirror opened apps to your PC Taskbar or Mac Dock
                  </div>
                </div>
                <Toggle
                  on={autoMirror}
                  onChange={setAutoMirrorOSTaskbar}
                />
              </div>
            </div>

            <div className="border-t border-line pt-3">
              <div className="mb-2 text-[11px] font-semibold">
                Add Custom Shortcut to Top Bar
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newLabel.trim() || !newTarget.trim()) return;
                  setCustomItems((prev) => [
                    ...prev,
                    {
                      id: `tb-${Date.now()}`,
                      label: newLabel.trim(),
                      target: newTarget.trim(),
                      kind: newKind,
                    },
                  ]);
                  setNewLabel("");
                }}
                className="flex flex-wrap gap-2"
              >
                <input
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Button label (e.g. Deploy)"
                  className="wd-input w-36 flex-1"
                />
                <select
                  value={newKind}
                  onChange={(e) =>
                    setNewKind(e.target.value as "app" | "cmd" | "url")
                  }
                  className="wd-input"
                >
                  <option value="app">Open App ID</option>
                  <option value="cmd">Terminal Cmd</option>
                  <option value="url">Web App URL</option>
                </select>
                <input
                  value={newTarget}
                  onChange={(e) => setNewTarget(e.target.value)}
                  placeholder={
                    newKind === "app"
                      ? "files, paint, music..."
                      : newKind === "cmd"
                        ? "neofetch"
                        : "https://..."
                  }
                  className="wd-input w-40 flex-1"
                />
                <button type="submit" className="wd-primary">
                  Add
                </button>
              </form>

              {customItems.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {customItems.map((ci) => (
                    <span
                      key={ci.id}
                      className="flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-[11px]"
                    >
                      {ci.label}
                      <button
                        onClick={() =>
                          setCustomItems((prev) =>
                            prev.filter((x) => x.id !== ci.id),
                          )
                        }
                        className="text-muted hover:text-red-500"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function Dock() {
  const windows = useOS((s) => s.windows);
  const active = useOS((s) => s.activeId);
  const { layout } = useSettings();
  const [pinned, setPinned] = usePersistent("dock.pins", PINNED_TASKBAR);

  // Include all unpinned native apps that currently have open windows (including 'welcome'!)
  const extraNative = [...new Set(windows.map((w) => w.appId))].filter(
    (id) => !pinned.includes(id) && id !== "webapp" && APP_META[id],
  );
  const apps = [...pinned, ...extraNative].filter((id) => APP_META[id]);

  // Also include individual running 'webapp' windows (Google Apps, ArtCraft, Store Web Apps)
  const runningWebApps = windows.filter((w) => w.appId === "webapp");

  const click = (id: string) => {
    const wins = windows.filter((w) => w.appId === id);
    if (!wins.length) openApp(id);
    else taskbarToggle([...wins].sort((a, b) => b.z - a.z)[0].id);
    setPanel(null);
  };

  const context = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    const wins = windows.filter((w) => w.appId === id);
    showMenu(e.clientX, e.clientY - 190, [
      {
        label: `Open ${APP_META[id].name} in Web Dock`,
        onClick: () => openApp(id),
      },
      {
        label: "Show in PC Taskbar / Mac Dock (Full Window)",
        onClick: () => {
          if (wins.length > 0) {
            popOutWindowToOSTaskbar(wins[wins.length - 1], "portal");
          } else {
            const wid = openApp(id);
            setTimeout(() => {
              const target = os.get().windows.find((x) => x.id === wid);
              if (target) popOutWindowToOSTaskbar(target, "portal");
            }, 80);
          }
        },
      },
      {
        label: "Mirror in PC Taskbar / Mac Dock (Keep in Web Dock)",
        onClick: () => {
          if (wins.length > 0) {
            popOutWindowToOSTaskbar(wins[wins.length - 1], "companion");
          } else {
            const wid = openApp(id);
            setTimeout(() => {
              const target = os.get().windows.find((x) => x.id === wid);
              if (target) popOutWindowToOSTaskbar(target, "companion");
            }, 80);
          }
        },
      },
      {
        label: "Download PC Taskbar / Mac Dock Shortcut",
        onClick: () =>
          downloadOSTaskbarShortcut(
            APP_META[id].name,
            window.location.href,
            layout === "windows" ? "windows" : "mac",
          ),
      },
      ...wins.map((w) => ({
        label: w.title,
        onClick: () => focusWindow(w.id),
      })),
      { separator: true },
      {
        label: pinned.includes(id) ? "Remove from Dock" : "Keep in Dock",
        onClick: () =>
          setPinned((p) =>
            p.includes(id) ? p.filter((v) => v !== id) : [...p, id],
          ),
      },
      {
        label: "Quit",
        disabled: !wins.length,
        danger: true,
        onClick: () => wins.forEach((w) => void closeWindow(w.id)),
      },
    ]);
  };

  const utility = (
    label: string,
    icon: React.ReactNode,
    action: () => void,
  ) => (
    <button className="dock-item" aria-label={label} onClick={action}>
      <span className="dock-label">{label}</span>
      <span className="dock-util">{icon}</span>
      <span className="h-[5px]" />
    </button>
  );

  if (layout === "windows")
    return (
      <div className="windows-taskbar glass border-t border-line">
        <button
          className="wd-iconbtn mr-2 text-accent"
          title="Start"
          onClick={() => togglePanel("start")}
        >
          <Grid2X2 size={23} />
        </button>
        <button
          className="wd-iconbtn mr-2"
          title="Task View"
          onClick={() => togglePanel("overview")}
        >
          <AppWindow size={21} />
        </button>
        {apps.map((id) => {
          const appWins = windows.filter((w) => w.appId === id);
          const isRunning = appWins.length > 0;
          const isActive = appWins.some((w) => w.id === active && !w.minimized);
          return (
            <button
              key={id}
              data-dock-app={id}
              data-running={isRunning ? "true" : "false"}
              data-active={isActive ? "true" : "false"}
              className={`relative flex size-11 shrink-0 flex-col items-center justify-center rounded-md pb-1 ${isActive ? "bg-accent/15" : "hover:bg-white/20"}`}
              title={APP_META[id].name}
              onClick={() => click(id)}
              onContextMenu={(e) => context(e, id)}
            >
              <AppIcon appId={id} size={28} />
              {isRunning && (
                <span
                  className={`dock-dot absolute bottom-1 ${isActive ? "active" : ""}`}
                />
              )}
            </button>
          );
        })}
        {runningWebApps.map((w) => {
          const isActive = w.id === active && !w.minimized;
          const wTitle = w.props?.title || w.title || "Web App";
          return (
            <button
              key={w.id}
              data-dock-app={wTitle}
              data-running="true"
              data-active={isActive ? "true" : "false"}
              className={`relative flex size-11 shrink-0 flex-col items-center justify-center rounded-md pb-1 ${isActive ? "bg-accent/15" : "hover:bg-white/20"}`}
              title={wTitle}
              onClick={() => taskbarToggle(w.id)}
            >
              <div
                className="grid size-[28px] place-items-center rounded-lg text-[11px] font-bold text-white shadow-sm"
                style={{ background: w.props?.color || "#6366f1" }}
              >
                {wTitle.slice(0, 2).toUpperCase()}
              </div>
              <span
                className={`dock-dot absolute bottom-1 ${isActive ? "active" : ""}`}
              />
            </button>
          );
        })}
        <button
          className="task-extra absolute right-3 flex items-center gap-3 text-[11px]"
          title="Control Center and clock"
          onClick={() => togglePanel("quick")}
        >
          <Wifi size={14} />
          <Volume2 size={14} />
          <span>
            {new Date().toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            })}
          </span>
        </button>
        <button
          className="absolute inset-y-0 right-0 w-2 border-l border-line hover:bg-white/20"
          title="Show Desktop"
          onClick={showDesktop}
        />
      </div>
    );

  return (
    <div className="dock-shell">
      <nav className="dock" aria-label="Application dock">
        {utility("Launchpad", <Grid2X2 size={25} />, () =>
          togglePanel("start"),
        )}
        {apps.map((id) => {
          const appWins = windows.filter((w) => w.appId === id);
          const isRunning = appWins.length > 0;
          const isActive = appWins.some((w) => w.id === active && !w.minimized);
          return (
            <button
              key={id}
              data-dock-app={id}
              data-running={isRunning ? "true" : "false"}
              data-active={isActive ? "true" : "false"}
              className="dock-item"
              title={APP_META[id].name}
              onClick={() => click(id)}
              onContextMenu={(e) => context(e, id)}
            >
              <span className="dock-label">{APP_META[id].name}</span>
              <AppIcon appId={id} size={46} />
              <span className="flex h-[5px] items-center justify-center gap-1">
                {isRunning && (
                  <span className={`dock-dot ${isActive ? "active" : ""}`} />
                )}
                {appWins.length > 1 && <span className="dock-dot" />}
              </span>
            </button>
          );
        })}
        {runningWebApps.map((w) => {
          const isActive = w.id === active && !w.minimized;
          const wTitle = w.props?.title || w.title || "Web App";
          return (
            <button
              key={w.id}
              data-dock-app={wTitle}
              data-running="true"
              data-active={isActive ? "true" : "false"}
              className="dock-item"
              title={wTitle}
              onClick={() => taskbarToggle(w.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                showMenu(e.clientX, e.clientY - 120, [
                  { label: wTitle, onClick: () => focusWindow(w.id) },
                  {
                    label: "Show in PC Taskbar / Mac Dock",
                    onClick: () => popOutWindowToOSTaskbar(w, "portal"),
                  },
                  {
                    label: "Mirror in PC Taskbar / Mac Dock",
                    onClick: () => popOutWindowToOSTaskbar(w, "companion"),
                  },
                  { separator: true },
                  {
                    label: "Quit",
                    danger: true,
                    onClick: () => void closeWindow(w.id),
                  },
                ]);
              }}
            >
              <span className="dock-label">{wTitle}</span>
              <div
                className="app-icon grid size-[46px] place-items-center text-[16px] font-bold text-white"
                style={{
                  borderRadius: 46 * 0.24,
                  background: w.props?.color || "#6366f1",
                }}
              >
                {wTitle.slice(0, 2).toUpperCase()}
              </div>
              <span className="flex h-[5px] items-center justify-center">
                <span className={`dock-dot ${isActive ? "active" : ""}`} />
              </span>
            </button>
          );
        })}
        <div className="dock-divider" />
        {utility("Mission Control", <AppWindow size={26} />, () =>
          togglePanel("overview"),
        )}
        {utility("Downloads", <Download size={25} />, () =>
          openApp("files", { path: HOME + "/Downloads" }),
        )}
        {utility("Trash", <Trash2 size={25} />, () =>
          openApp("files", { path: HOME + "/.Trash" }),
        )}
      </nav>
    </div>
  );
}
type CustomApp = { id: string; name: string; url: string };
export function Launchpad() {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All apps");
  const [custom, setCustom] = usePersistent<CustomApp[]>("custom-apps", []);
  const launch = (id: string) => {
    openApp(id);
    setPanel(null);
  };
  return (
    <div
      className="launchpad fixed inset-0 z-[9600] overflow-y-auto bg-[#252035bb] px-6 py-14 text-white backdrop-blur-2xl"
      onClick={(e) => e.target === e.currentTarget && setPanel(null)}
    >
      <div className="mx-auto max-w-[900px]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <DockMark size={29} />
            <h1 className="text-[24px] font-medium tracking-[-.6px]">
              Your applications
            </h1>
          </div>
          <button
            aria-label="Close Launchpad"
            onClick={() => setPanel(null)}
            className="rounded-full bg-white/10 p-2"
          >
            <X size={17} />
          </button>
        </div>
        <div className="mx-auto my-8 flex max-w-sm items-center gap-3 rounded-xl border border-white/20 bg-white/10 px-4">
          <Search size={16} className="text-white/50" />
          <input
            autoFocus
            placeholder="Search apps, suites, and more"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full bg-transparent py-3 text-[13px] !text-white outline-none placeholder:text-white/50"
          />
        </div>
        <div className="mb-6 flex justify-center gap-2">
          {["All apps", "Native", "ArtCraft", "Google", "My apps"].map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`rounded-full px-4 py-1.5 text-[11px] ${category === c ? "bg-white/20" : "text-white/55 hover:bg-white/10"}`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-x-5 gap-y-6 sm:grid-cols-5 md:grid-cols-7">
          {["All apps", "Native"].includes(category) &&
            APP_LIST.filter(
              (a) =>
                !a.hidden &&
                (a.name + a.keywords).toLowerCase().includes(q.toLowerCase()),
            ).map((a) => (
              <button
                key={a.id}
                className="quick-app !text-white hover:!bg-white/10"
                onClick={() => launch(a.id)}
              >
                <AppIcon appId={a.id} size={55} />
                <span className="text-[11px]">{a.name}</span>
              </button>
            ))}
          {["All apps", "ArtCraft"].includes(category) &&
            CRAFT_APPS.filter((a) =>
              a.name.toLowerCase().includes(q.toLowerCase()),
            ).map((a) => (
              <button
                key={a.id}
                className="quick-app !text-white hover:!bg-white/10"
                onClick={() => {
                  launchCraft(a.id);
                  setPanel(null);
                }}
              >
                <div
                  className="grid size-[55px] place-items-center rounded-[14px] border border-white/20 text-[21px] font-semibold shadow-lg"
                  style={{
                    background: `linear-gradient(140deg,${a.color},${a.color}99)`,
                  }}
                >
                  {a.short}
                </div>
                <span className="text-[11px]">{a.name}</span>
              </button>
            ))}
          {["All apps", "Google"].includes(category) &&
            GOOGLE_APPS.filter((a) =>
              a.name.toLowerCase().includes(q.toLowerCase()),
            ).map((a) => (
              <button
                key={a.id}
                className="quick-app !text-white hover:!bg-white/10"
                onClick={() => {
                  launchGoogleApp(a.id);
                  setPanel(null);
                }}
              >
                <div
                  className="grid size-[55px] place-items-center rounded-[14px] bg-white text-[25px] font-semibold shadow-lg"
                  style={{ color: a.color }}
                >
                  {a.letter}
                </div>
                <span className="flex items-center gap-1 text-[11px]">
                  {a.name}
                </span>
              </button>
            ))}
          {["All apps", "My apps"].includes(category) &&
            custom
              .filter((a) => a.name.toLowerCase().includes(q.toLowerCase()))
              .map((a) => (
                <button
                  key={a.id}
                  className="quick-app !text-white hover:!bg-white/10"
                  onClick={() => launchCustom(a)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    showMenu(e.clientX, e.clientY, [
                      {
                        label: "Remove shortcut",
                        danger: true,
                        onClick: () =>
                          setCustom((c) => c.filter((v) => v.id !== a.id)),
                      },
                    ]);
                  }}
                >
                  <div className="grid size-[55px] place-items-center rounded-[14px] bg-indigo-400 text-xl font-semibold">
                    {a.name.slice(0, 1)}
                  </div>
                  <span>{a.name}</span>
                </button>
              ))}
        </div>
        <div className="mt-10 flex justify-center">
          <AddAppButton
            onAdd={(a) => {
              setCustom((c) => [...c, a]);
              setCategory("My apps");
            }}
          />
        </div>
      </div>
    </div>
  );
}
function launchCustom(a: CustomApp) {
  openApp("webapp", { title: a.name, url: a.url });
  setPanel(null);
}
export function Spotlight() {
  useFS();
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(0);
  const [custom] = usePersistent<CustomApp[]>("custom-apps", []);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  useEffect(() => setSelected(0), [q]);
  const query = q.trim();
  const search = query.toLowerCase();
  const results: {
    title: string;
    sub: string;
    icon: React.ReactNode;
    action: () => void;
  }[] = [];
  if (query.startsWith(">"))
    results.push({
      title: query.slice(1).trim() || "Run a shell command",
      sub: "Terminal command",
      icon: <Command size={23} />,
      action: () => openApp("terminal", { command: query.slice(1).trim() }),
    });
  else {
    try {
      if (/[\d]/.test(query) && /[+\-*/^()]/.test(query)) {
        const result = calculate(query);
        results.push({
          title: `${result}`,
          sub: `${query} = ${result}`,
          icon: <span className="text-xl">=</span>,
          action: () => openApp("calculator", { expression: query }),
        });
      }
    } catch {
      /* Not a math expression. */
    }
    APP_LIST.filter(
      (a) =>
        !a.hidden &&
        (!search || `${a.name} ${a.keywords}`.toLowerCase().includes(search)),
    )
      .slice(0, 5)
      .forEach((a) =>
        results.push({
          title: a.name,
          sub: "Application",
          icon: <AppIcon appId={a.id} size={30} />,
          action: () => openApp(a.id),
        }),
      );
    if (search) {
      searchFiles(search, 4).forEach((f) =>
        results.push({
          title: f.name,
          sub: f.path,
          icon: (
            <FileIcon name={f.name} dir={f.node.type === "dir"} size={27} />
          ),
          action: () => openPath(f.path),
        }),
      );
      CRAFT_APPS.filter((a) => a.name.toLowerCase().includes(search))
        .slice(0, 3)
        .forEach((a) =>
          results.push({
            title: a.name,
            sub: "ArtCraft application",
            icon: <Sparkles size={23} />,
            action: () => launchCraft(a.id),
          }),
        );
      GOOGLE_APPS.filter((a) => a.name.toLowerCase().includes(search))
        .slice(0, 3)
        .forEach((a) =>
          results.push({
            title: a.name,
            sub: "Google App (Opens in Web Dock)",
            icon: <Globe size={23} />,
            action: () => launchGoogleApp(a.id),
          }),
        );
      STORE_WEB_APPS.filter((a) => a.name.toLowerCase().includes(search))
        .slice(0, 3)
        .forEach((a) =>
          results.push({
            title: a.name,
            sub: "App Store Web App (Opens in Web Dock)",
            icon: <AppWindow size={23} />,
            action: () => launchStoreWebApp(a),
          }),
        );
      custom
        .filter((a) => a.name.toLowerCase().includes(search))
        .forEach((a) =>
          results.push({
            title: a.name,
            sub: "Custom web app",
            icon: <AppWindow size={23} />,
            action: () => launchCustom(a),
          }),
        );
      results.push({
        title: `Search Web Dock for "${query}"`,
        sub: "Opens in Web Dock Chrome",
        icon: <Search size={23} />,
        action: () =>
          openApp("browser", {
            url: `webdock://search?q=${encodeURIComponent(query)}`,
          }),
      });
    }
  }
  const activate = (i: number) => {
    results[i]?.action();
    setPanel(null);
  };
  return (
    <div
      className="palette-overlay animate-fade"
      onClick={(e) => e.target === e.currentTarget && setPanel(null)}
    >
      <div className="palette-box glass-strong animate-pop">
        <div className="flex items-center gap-4 border-b border-line px-5">
          <Search size={23} className="text-muted" />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelected((i) => (i + 1) % results.length);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelected((i) => (i - 1 + results.length) % results.length);
              } else if (e.key === "Enter") activate(selected);
            }}
            placeholder="Find something. Do anything."
            className="w-full bg-transparent py-5 text-[20px] font-light outline-none placeholder:text-muted"
          />
          <kbd className="rounded border border-line px-1.5 py-0.5 text-[9px] text-muted">
            esc
          </kbd>
        </div>
        <div className="max-h-[50vh] overflow-auto p-2">
          {results.map((r, i) => (
            <button
              key={`${r.title}-${i}`}
              className={`palette-item ${i === selected ? "selected" : ""}`}
              onMouseEnter={() => setSelected(i)}
              onClick={() => activate(i)}
            >
              <span className="grid w-8 place-items-center text-accent">
                {r.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-medium">
                  {r.title}
                </span>
                <span className="mt-0.5 block truncate text-[10px] text-muted">
                  {r.sub}
                </span>
              </span>
              {i === selected && (
                <span className="text-xs text-muted">&crarr;</span>
              )}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-[9px] text-muted">
          <span>Apps, files, calculations, and a little bit of magic.</span>
          <span>Type &gt; for Terminal</span>
        </div>
      </div>
    </div>
  );
}
export function Toggle({
  on,
  onChange,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      className={`toggle ${on ? "on" : ""}`}
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
    >
      <span />
    </button>
  );
}
export function QuickPanel() {
  const s = useSettings();
  const battery = useBattery();
  const tile = (
    label: string,
    sub: string,
    icon: React.ReactNode,
    on: boolean,
    click: () => void,
  ) => (
    <button
      className={`flex items-center gap-3 rounded-xl p-3 text-left ${on ? "bg-accent/10" : "bg-surface-2"}`}
      onClick={click}
    >
      <span
        className={`grid size-9 place-items-center rounded-full ${on ? "bg-accent text-white" : "bg-surface-3 text-muted"}`}
      >
        {icon}
      </span>
      <span>
        <span className="block text-[11px] font-semibold">{label}</span>
        <span className="text-[9px] text-muted">{sub}</span>
      </span>
    </button>
  );
  return (
    <div
      className={`glass-strong animate-rise fixed right-4 z-[9200] w-[340px] max-w-[calc(100vw-24px)] rounded-2xl border border-white/40 p-4 shadow-2xl ${s.layout === "mac" ? "top-11" : "bottom-16"}`}
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[13px] font-semibold">Control Center</h2>
        <button className="wd-iconbtn" onClick={() => openApp("settings")}>
          <Settings2 size={15} />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {tile(
          "Wi-Fi",
          s.wifi
            ? navigator.onLine
              ? "Connected"
              : "No internet"
            : "Browsing paused",
          <Wifi size={17} />,
          s.wifi,
          () => setSettings({ wifi: !s.wifi }),
        )}
        {tile(
          "Bluetooth",
          "Browser only",
          <Bluetooth size={17} />,
          s.bluetooth,
          () => setSettings({ bluetooth: !s.bluetooth }),
        )}
        {tile(
          "Appearance",
          s.theme === "light" ? "Light" : "Dark",
          s.theme === "light" ? <Sun size={17} /> : <Moon size={17} />,
          s.theme === "dark",
          () => setSettings({ theme: s.theme === "dark" ? "light" : "dark" }),
        )}
        {tile(
          "Do Not Disturb",
          s.dnd ? "On" : "Off",
          <Bell size={17} />,
          s.dnd,
          () => setSettings({ dnd: !s.dnd }),
        )}
      </div>
      <div className="my-4 rounded-xl bg-surface-2 p-3">
        <div className="mb-2 flex justify-between text-[10px]">
          <span>Display</span>
          <span className="text-muted">{s.brightness}%</span>
        </div>
        <div className="flex items-center gap-3">
          <Sun size={17} className="text-muted" />
          <input
            aria-label="Screen brightness"
            type="range"
            min="25"
            max="100"
            value={s.brightness}
            onChange={(e) => setSettings({ brightness: +e.target.value })}
            className="w-full"
          />
        </div>
        <div className="mt-4 flex items-center justify-between text-[10px]">
          <span>Night Light</span>
          <Toggle
            on={s.nightLight}
            onChange={(nightLight) => setSettings({ nightLight })}
          />
        </div>
      </div>
      <div className="mb-4 rounded-xl bg-surface-2 p-3">
        <div className="mb-2 text-[10px]">Sound</div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSettings({ muted: !s.muted })}
            aria-label="Toggle mute"
          >
            {s.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <input
            aria-label="Master volume"
            type="range"
            min="0"
            max="100"
            value={s.muted ? 0 : s.volume}
            onChange={(e) =>
              setSettings({ volume: +e.target.value, muted: false })
            }
            className="w-full"
          />
        </div>
      </div>
      <div className="mb-4">
        <div className="mb-2 text-[10px] font-medium">
          Make yourself at home
        </div>
        <div className="grid grid-cols-2 gap-2">
          {["mac", "windows"].map((l) => (
            <button
              key={l}
              className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-[10px] ${s.layout === l ? "border-accent/40 bg-accent/10 text-accent" : "border-line"}`}
              onClick={() => setSettings({ layout: l as "mac" | "windows" })}
            >
              {l === "mac" ? <DockMark size={15} /> : <Grid2X2 size={15} />}{" "}
              {l === "mac" ? "macOS" : "Windows 11"}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-line pt-3 text-[10px] text-muted">
        <span>
          {battery
            ? `${Math.round(battery.level * 100)}% battery${battery.charging ? " · charging" : ""}`
            : "Web Dock 2.0"}
        </span>
        <div className="flex">
          <button
            className="wd-iconbtn"
            title="Fullscreen"
            onClick={() => {
              const p = document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen?.();
              p?.catch(
                () =>
                  void ask.alert(
                    "Fullscreen unavailable",
                    "Your browser does not permit fullscreen here.",
                  ),
              );
            }}
          >
            <Maximize size={14} />
          </button>
          <button
            className="wd-iconbtn"
            title="Lock Screen"
            onClick={() => powerAction("lock")}
          >
            <Lock size={14} />
          </button>
          <button
            className="wd-iconbtn"
            title="Shut Down"
            onClick={() => powerAction("shutdown")}
          >
            <Power size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
export function NotificationPanel() {
  const now = useNow();
  const [month, setMonth] = useState(
    new Date(now.getFullYear(), now.getMonth(), 1),
  );
  const [day, setDay] = useState(now.getDate());
  const notifications = useOS((s) => s.notifications);
  const s = useSettings();
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const blank = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  return (
    <div
      className={`glass-strong animate-rise fixed right-3 z-[9200] flex w-[340px] max-w-[calc(100vw-24px)] flex-col overflow-y-auto rounded-2xl border border-line p-5 shadow-2xl ${s.layout === "mac" ? "top-11 max-h-[calc(100vh-65px)]" : "bottom-16 max-h-[calc(100vh-85px)]"}`}
    >
      <h2 className="text-lg font-medium tracking-[-.5px]">
        {now.toLocaleDateString([], {
          weekday: "long",
          month: "long",
          day: "numeric",
        })}
      </h2>
      <div className="my-5 flex items-center justify-between">
        <span className="text-[12px] font-semibold">
          {month.toLocaleDateString([], { month: "long", year: "numeric" })}
        </span>
        <div className="flex">
          <button
            className="wd-iconbtn"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
            }
          >
            <ChevronLeft size={15} />
          </button>
          <button
            className="wd-iconbtn"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
            }
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-[11px]">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={i} className="mb-2 text-[10px] text-muted">
            {d}
          </span>
        ))}
        {Array.from({ length: blank }, (_, i) => (
          <span key={`b${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => (
          <button
            key={i}
            onClick={() => setDay(i + 1)}
            className={`mx-auto grid size-8 place-items-center rounded-full ${day === i + 1 ? "bg-accent text-white" : "hover:bg-surface-3"}`}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="my-5 flex items-center justify-between border-y border-line py-4 text-[11px]">
        <span>Do Not Disturb</span>
        <Toggle on={s.dnd} onChange={(dnd) => setSettings({ dnd })} />
      </div>
      <div className="mb-3 flex justify-between">
        <h3 className="text-[11px] font-semibold">Notifications</h3>
        <button
          className="text-[10px] text-muted"
          onClick={() => {
            os.set({ notifications: [] });
            saveJSON("notifications", []);
          }}
        >
          Clear all
        </button>
      </div>
      {notifications.length ? (
        notifications.map((n, i) => (
          <div
            key={`${n.id}-${i}`}
            className="mb-2 rounded-xl bg-surface-2 p-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold">{n.title}</span>
              <span className="text-[8px] text-muted">
                {n.time
                  ? new Date(n.time).toLocaleTimeString([], {
                      hour: "numeric",
                      minute: "2-digit",
                    })
                  : ""}
              </span>
            </div>
            <p className="mt-1 text-[10px] leading-5 text-muted">{n.body}</p>
          </div>
        ))
      ) : (
        <div className="py-6 text-center text-[11px] text-muted">
          All caught up. A little quiet is nice.
        </div>
      )}
    </div>
  );
}
export function Overview() {
  const wins = useOS((s) => s.windows);
  return (
    <div className="overview animate-fade">
      <div className="flex items-center justify-between text-white">
        <div>
          <div className="text-[10px] tracking-[2px] text-white/50">
            YOUR WORKSPACE
          </div>
          <h1 className="mt-2 text-3xl font-light">A little perspective.</h1>
        </div>
        <div className="flex gap-3">
          <button
            className="rounded-full bg-white/15 px-4 py-2 text-xs"
            onClick={showDesktop}
          >
            Show Desktop
          </button>
          <button
            aria-label="Close Mission Control"
            onClick={() => setPanel(null)}
          >
            <X size={21} />
          </button>
        </div>
      </div>
      <div className="overview-grid">
        {wins.map((w) => (
          <div key={w.id} className="group">
            <div className="mb-3 flex items-center gap-2 text-[12px] text-white">
              <AppIcon appId={w.appId} size={22} />
              <span className="flex-1 truncate">{w.title}</span>
              <button
                onClick={() => void closeWindow(w.id)}
                className="rounded-full bg-white/10 p-1 hover:bg-red-400"
              >
                <X size={13} />
              </button>
            </div>
            <button
              className="window-preview w-full"
              onClick={() => {
                focusWindow(w.id);
                setPanel(null);
              }}
            >
              <WindowThumbnail windowId={w.id} />
            </button>
          </div>
        ))}
      </div>
      {!wins.length && (
        <div className="py-20 text-center text-white/70">
          A clean slate. Open an app from your Dock.
        </div>
      )}
    </div>
  );
}
export function WidgetPicker() {
  return (
    <div className="glass-strong animate-rise fixed right-4 top-12 z-[9200] w-72 rounded-2xl border border-line p-5 shadow-2xl">
      <h2 className="text-[15px] font-semibold">A little more you.</h2>
      <p className="mb-4 mt-1 text-[11px] text-muted">
        Add a widget, then drag its top edge to arrange.
      </p>
      {[
        ["clock", "Digital Clock"],
        ["analog", "Analog Clock"],
        ["note", "Sticky Note"],
        ["todo", "To-Do List"],
        ["pomodoro", "Pomodoro Timer"],
        ["resources", "Resource Monitor"],
      ].map(([id, name]) => (
        <button
          className="palette-item text-[12px] hover:bg-surface-2"
          key={id}
          onClick={() => {
            window.dispatchEvent(
              new CustomEvent("webdock:add-widget", { detail: id }),
            );
            setPanel(null);
          }}
        >
          <Plus size={14} className="text-accent" />
          {name}
        </button>
      ))}
    </div>
  );
}
