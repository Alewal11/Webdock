import { useState } from "react";
import {
  Check,
  Download,
  ExternalLink,
  Grid2X2,
  Laptop,
  MonitorUp,
  Pin,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
} from "lucide-react";
import { APP_LIST, PINNED_TASKBAR } from "../os/appMeta";
import {
  CRAFT_APPS,
  GOOGLE_APPS,
  launchGoogleApp,
  launchStoreWebApp,
  promptExternalPopup,
  STORE_WEB_APPS,
} from "../os/catalog";
import { launchCraft } from "./ArtCraft";
import { ask, notify, openApp, os, type AppProps } from "../os/store";
import { AppIcon } from "../os/icons";
import { safeURL, usePersistent } from "../os/persist";
import { HOME, writeFile } from "../os/fs";
import {
  downloadOSTaskbarShortcut,
  popOutWindowToOSTaskbar,
} from "../os/osTaskbarBridge";
import { useAppCommands } from "../os/appCommands";

export interface CustomStoreApp {
  id: string;
  name: string;
  short: string;
  desc: string;
  url: string;
  color: string;
  category: string;
}

type StoreTab =
  | "discover"
  | "google"
  | "artcraft"
  | "webapps"
  | "native"
  | "installed"
  | "custom";

export default function AppStore({ winId }: AppProps) {
  const [tab, setTab] = useState<StoreTab>("discover");
  useAppCommands(winId, "appstore", (cmd, payload) => {
    if (cmd === "tab" && payload) setTab(payload);
  });
  const [query, setQuery] = useState("");
  const [installed, setInstalled] = usePersistent<string[]>(
    "store.installed",
    [
      "files",
      "browser",
      "appstore",
      "hostwindows",
      "artcraft",
      "terminal",
      "notepad",
      "music",
      "paint",
      "calculator",
      "youtube",
      "docs",
      "excalidraw",
      "photopea",
    ],
  );
  const [pinned, setPinned] = usePersistent<string[]>(
    "dock.pins",
    PINNED_TASKBAR,
  );
  const [customApps, setCustomApps] = usePersistent<CustomStoreApp[]>(
    "custom-apps",
    [],
  );

  // Custom app form state
  const [newName, setNewName] = useState("");
  const [newUrl, setNewUrl] = useState("https://");
  const [newDesc, setNewDesc] = useState("");
  const [newColor, setNewColor] = useState("#7860d7");

  const q = query.trim().toLowerCase();

  const toggleInstall = (
    id: string,
    name: string,
    shortcutPayload: string,
  ) => {
    const isInst = installed.includes(id);
    if (isInst) {
      setInstalled((prev) => prev.filter((x) => x !== id));
      notify("Removed from Installed", `${name} was uninstalled.`, "appstore");
    } else {
      setInstalled((prev) => [...new Set([...prev, id])]);
      try {
        writeFile(`${HOME}/Applications/${name}.app`, shortcutPayload);
      } catch {
        /* ignore */
      }
      notify(
        `Installed ${name}`,
        `${name} is now in your Applications folder and Launchpad.`,
        "appstore",
      );
    }
  };

  const addShortcutToDesktop = (name: string, payload: string) => {
    try {
      writeFile(`${HOME}/Desktop/${name}.app`, payload);
      notify(
        "Added to Desktop",
        `${name}.app shortcut placed on your Web Dock Desktop.`,
        "appstore",
      );
    } catch (e) {
      void ask.alert("Could not create shortcut", (e as Error).message);
    }
  };

  const openAndDockToOSTaskbar = (launchFn: () => void) => {
    launchFn();
    setTimeout(() => {
      const topWin = [...os.get().windows].sort((a, b) => b.z - a.z)[0];
      if (topWin) {
        popOutWindowToOSTaskbar(topWin);
      }
    }, 120);
  };

  const handleCreateCustomApp = (e: React.FormEvent) => {
    e.preventDefault();
    const valid = safeURL(newUrl.trim());
    if (!newName.trim() || !valid) {
      void ask.alert(
        "Check app details",
        "Please provide an app name and a valid http:// or https:// URL.",
      );
      return;
    }
    const id = `custom-${Date.now()}`;
    const entry: CustomStoreApp = {
      id,
      name: newName.trim(),
      short: newName.trim().slice(0, 2).toUpperCase(),
      desc: newDesc.trim() || "Custom web application installed via App Store.",
      url: valid,
      color: newColor,
      category: "Custom",
    };
    setCustomApps((prev) => [...prev, entry]);
    setInstalled((prev) => [...prev, id]);
    try {
      writeFile(
        `${HOME}/Applications/${entry.name}.app`,
        `web:${JSON.stringify(entry)}`,
      );
    } catch {
      /* ignore */
    }
    notify("App installed", `${entry.name} added to Web Dock App Store.`);
    setNewName("");
    setNewUrl("https://");
    setNewDesc("");
    setTab("installed");
  };

  const navItem = (id: StoreTab, label: string, Icon: typeof ShoppingBag) => (
    <button
      key={id}
      onClick={() => setTab(id)}
      className={`wd-nav ${tab === id ? "active" : ""}`}
    >
      <Icon size={15} />
      <span className="nav-text">{label}</span>
    </button>
  );

  return (
    <div className="flex h-full bg-surface">
      <aside className="wd-sidebar">
        <div className="mb-4 flex items-center gap-2.5 px-3 text-[13px] font-semibold">
          <ShoppingBag size={18} className="text-accent" />
          <span className="nav-text">App Store</span>
        </div>
        {navItem("discover", "Discover", Sparkles)}
        {navItem("google", "Google Workspace", Grid2X2)}
        {navItem("artcraft", "ArtCraft Suite", Sparkles)}
        {navItem("webapps", "Web & Cloud Apps", ShoppingBag)}
        {navItem("native", "System & Native", Laptop)}
        {navItem("installed", `Installed (${installed.length})`, Check)}
        <div className="wd-sidebar-label">DEVELOPER</div>
        {navItem("custom", "Install Custom URL", Plus)}
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-widest text-accent">
              WEB DOCK APP STORE
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg">
              {tab === "discover"
                ? "Apps for every workflow."
                : tab === "google"
                  ? "Google Workspace & Media"
                  : tab === "artcraft"
                    ? "ArtCraft Open Creative Suite"
                    : tab === "webapps"
                      ? "Embedded Web & Cloud Apps"
                      : tab === "native"
                        ? "Built-in Native Applications"
                        : tab === "installed"
                          ? "Installed Applications"
                          : "Install Custom Web App"}
            </h1>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2">
            <Search size={14} className="text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search App Store…"
              className="w-44 bg-transparent text-[12px] outline-none"
            />
          </div>
        </div>

        {tab === "discover" && !q && (
          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-accent/25 bg-gradient-to-br from-accent/15 via-surface-2 to-surface p-5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                IN-DOCK WORKSPACE
              </div>
              <h2 className="mt-1 text-lg font-semibold text-fg">
                Google Apps & Web Apps Run Inside Web Dock
              </h2>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Every app opens inside a draggable, snappable Web Dock window by default — or click the OS Taskbar button to float any app in your PC Taskbar or Mac Dock.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  className="wd-primary"
                  onClick={() => launchGoogleApp("youtube")}
                >
                  Open YouTube in Dock
                </button>
                <button
                  className="wd-secondary"
                  onClick={() => setTab("google")}
                >
                  Browse Google Suite
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-surface-2/70 p-5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-500">
                HOST OS INTEGRATION
              </div>
              <h2 className="mt-1 text-lg font-semibold text-fg">
                PC / Mac Window Bridge & Computer Files
              </h2>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Stream open windows from your real PC or Mac live inside Web Dock, or mount your computer folders directly in Finder.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  className="wd-primary"
                  onClick={() => openApp("hostwindows")}
                >
                  Open PC / Mac Windows
                </button>
                <button
                  className="wd-secondary"
                  onClick={() => openApp("files", { path: "/mnt/host" })}
                >
                  Mount Computer Files
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === "custom" ? (
          <form
            onSubmit={handleCreateCustomApp}
            className="max-w-lg space-y-4 rounded-2xl border border-line bg-surface-2/60 p-6"
          >
            <h2 className="text-base font-semibold text-fg">
              Add Any Web App or Website to Web Dock
            </h2>
            <p className="text-[11px] text-muted">
              Installed apps open inside a Web Dock window by default, appear in Launchpad and `/Users/webdock/Applications`, and can also be popped out to your PC Taskbar or Mac Dock.
            </p>
            <div>
              <label className="mb-1 block text-[11px] font-medium">
                Application Name
              </label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Notion, Figma, Linear, Localhost App"
                className="wd-input w-full"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium">
                Application URL (HTTPS or HTTP)
              </label>
              <input
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://example.com"
                className="wd-input w-full"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium">
                Description
              </label>
              <input
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Short description of what this app does"
                className="wd-input w-full"
              />
            </div>
            <div className="flex items-center gap-3">
              <label className="text-[11px] font-medium">Icon Color</label>
              <input
                type="color"
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                className="size-8 rounded"
              />
            </div>
            <button type="submit" className="wd-primary">
              <Plus size={14} /> Install into Web Dock
            </button>
          </form>
        ) : (
          <div className="space-y-7">
            {/* Web & Cloud Apps */}
            {["discover", "webapps", "installed"].includes(tab) && (
              <section>
                <h2 className="mb-3 text-[13px] font-semibold text-fg">
                  Featured Cloud & Embedded Web Apps
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {[...STORE_WEB_APPS, ...customApps]
                    .filter((a) =>
                      tab === "installed" ? installed.includes(a.id) : true,
                    )
                    .filter((a) =>
                      `${a.name} ${a.desc} ${a.category}`
                        .toLowerCase()
                        .includes(q),
                    )
                    .map((app) => {
                      const isInst = installed.includes(app.id);
                      const payload = `web:${JSON.stringify(app)}`;
                      return (
                        <div
                          key={app.id}
                          className="flex flex-col justify-between rounded-xl border border-line bg-surface-2/40 p-4 transition-all hover:border-accent/40"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-3">
                              <div
                                className="grid size-11 shrink-0 place-items-center rounded-xl text-base font-bold text-white shadow-sm"
                                style={{ background: app.color }}
                              >
                                {app.short}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[13px] font-semibold text-fg">
                                  {app.name}
                                </div>
                                <div className="text-[10px] text-muted">
                                  {app.category} · Runs in Web Dock
                                </div>
                              </div>
                              {app.id.startsWith("custom-") && (
                                <button
                                  title="Delete custom app"
                                  onClick={() =>
                                    setCustomApps((c) =>
                                      c.filter((x) => x.id !== app.id),
                                    )
                                  }
                                  className="text-muted hover:text-red-400"
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>
                            <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
                              {app.desc}
                            </p>
                          </div>
                          <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                            <button
                              className="wd-primary !px-3 !py-1.5"
                              onClick={() => launchStoreWebApp(app)}
                            >
                              Open in Dock
                            </button>
                            <button
                              className="wd-secondary !px-2.5 !py-1.5"
                              onClick={() =>
                                toggleInstall(app.id, app.name, payload)
                              }
                            >
                              {isInst ? "Installed ✓" : "Install"}
                            </button>
                            <button
                              className="wd-iconbtn"
                              title="Open as standalone window in PC Taskbar / Mac Dock"
                              onClick={() =>
                                openAndDockToOSTaskbar(() =>
                                  launchStoreWebApp(app),
                                )
                              }
                            >
                              <MonitorUp size={13} />
                            </button>
                            <button
                              className="wd-iconbtn"
                              title="Add shortcut to Web Dock Desktop"
                              onClick={() =>
                                addShortcutToDesktop(app.name, payload)
                              }
                            >
                              <Pin size={13} />
                            </button>
                            <button
                              className="wd-iconbtn"
                              title="Download OS shortcut (.url / .webloc)"
                              onClick={() =>
                                downloadOSTaskbarShortcut(
                                  app.name,
                                  app.url,
                                  os.get().settings.layout === "windows"
                                    ? "windows"
                                    : "mac",
                                )
                              }
                            >
                              <Download size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>
            )}

            {/* Google Workspace Apps */}
            {["discover", "google", "installed"].includes(tab) && (
              <section>
                <h2 className="mb-3 text-[13px] font-semibold text-fg">
                  Google Workspace & Media (In-Dock Mode)
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {GOOGLE_APPS.filter((g) =>
                    tab === "installed" ? installed.includes(g.id) : true,
                  )
                    .filter((g) =>
                      `${g.name} ${g.desc}`.toLowerCase().includes(q),
                    )
                    .map((g) => {
                      const isInst = installed.includes(g.id);
                      const payload = `google:${g.id}`;
                      return (
                        <div
                          key={g.id}
                          className="flex flex-col justify-between rounded-xl border border-line bg-surface-2/40 p-4 transition-all hover:border-accent/40"
                        >
                          <div>
                            <div className="flex items-center gap-3">
                              <div
                                className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-lg font-bold shadow-sm"
                                style={{ color: g.color }}
                              >
                                {g.letter}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[13px] font-semibold text-fg">
                                  {g.name}
                                </div>
                                <div className="text-[10px] text-muted">
                                  Google · Opens in Web Dock
                                </div>
                              </div>
                            </div>
                            <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
                              {g.desc}
                            </p>
                          </div>
                          <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                            <button
                              className="wd-primary !px-3 !py-1.5"
                              onClick={() => launchGoogleApp(g.id)}
                            >
                              Open in Dock
                            </button>
                            <button
                              className="wd-secondary !px-2.5 !py-1.5"
                              onClick={() =>
                                toggleInstall(g.id, g.name, payload)
                              }
                            >
                              {isInst ? "Installed ✓" : "Install"}
                            </button>
                            <button
                              className="wd-iconbtn"
                              title="Open in PC Taskbar / Mac Dock window"
                              onClick={() =>
                                openAndDockToOSTaskbar(() =>
                                  launchGoogleApp(g.id),
                                )
                              }
                            >
                              <MonitorUp size={13} />
                            </button>
                            <button
                              className="wd-iconbtn"
                              title="Prompt to open external Google URL"
                              onClick={() =>
                                void promptExternalPopup(g.url, g.name)
                              }
                            >
                              <ExternalLink size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>
            )}

            {/* ArtCraft Creative Suite */}
            {["discover", "artcraft", "installed"].includes(tab) && (
              <section>
                <h2 className="mb-3 text-[13px] font-semibold text-fg">
                  ArtCraft Open-Source Creative Suite (17 Apps)
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {CRAFT_APPS.filter((a) =>
                    tab === "installed" ? installed.includes(a.id) : true,
                  )
                    .filter((a) =>
                      `${a.name} ${a.desc} ${a.category}`
                        .toLowerCase()
                        .includes(q),
                    )
                    .map((a) => {
                      const isInst = installed.includes(a.id);
                      const payload = `craft:${a.id}`;
                      return (
                        <div
                          key={a.id}
                          className="flex flex-col justify-between rounded-xl border border-line bg-surface-2/40 p-4 transition-all hover:border-accent/40"
                        >
                          <div>
                            <div className="flex items-center gap-3">
                              <div
                                className="grid size-11 shrink-0 place-items-center rounded-xl text-base font-bold"
                                style={{
                                  background: `${a.color}20`,
                                  color: a.color,
                                }}
                              >
                                {a.short}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[13px] font-semibold text-fg">
                                  {a.name}
                                </div>
                                <div className="text-[10px] text-muted">
                                  ArtCraft · {a.category}
                                </div>
                              </div>
                            </div>
                            <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
                              {a.desc}
                            </p>
                          </div>
                          <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                            <button
                              className="wd-primary !px-3 !py-1.5"
                              onClick={() => launchCraft(a.id)}
                            >
                              Open in Dock
                            </button>
                            <button
                              className="wd-secondary !px-2.5 !py-1.5"
                              onClick={() =>
                                toggleInstall(a.id, a.name, payload)
                              }
                            >
                              {isInst ? "Installed ✓" : "Install"}
                            </button>
                            <button
                              className="wd-iconbtn"
                              title="Open in PC Taskbar / Mac Dock window"
                              onClick={() =>
                                openAndDockToOSTaskbar(() => launchCraft(a.id))
                              }
                            >
                              <MonitorUp size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>
            )}

            {/* Native System Apps */}
            {["discover", "native", "installed"].includes(tab) && (
              <section>
                <h2 className="mb-3 text-[13px] font-semibold text-fg">
                  Native Web Dock Applications
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {APP_LIST.filter((a) => !a.hidden)
                    .filter((a) =>
                      tab === "installed" ? installed.includes(a.id) : true,
                    )
                    .filter((a) =>
                      `${a.name} ${a.keywords || ""} ${a.category}`
                        .toLowerCase()
                        .includes(q),
                    )
                    .map((a) => {
                      const isPinned = pinned.includes(a.id);
                      return (
                        <div
                          key={a.id}
                          className="flex flex-col justify-between rounded-xl border border-line bg-surface-2/40 p-4"
                        >
                          <div className="flex items-center gap-3">
                            <AppIcon appId={a.id} size={44} />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[13px] font-semibold text-fg">
                                {a.name}
                              </div>
                              <div className="text-[10px] text-muted">
                                Native · {a.category}
                              </div>
                            </div>
                          </div>
                          <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                            <button
                              className="wd-primary !px-3 !py-1.5"
                              onClick={() => openApp(a.id)}
                            >
                              Open
                            </button>
                            <button
                              className="wd-secondary !px-2.5 !py-1.5"
                              onClick={() =>
                                setPinned((p) =>
                                  p.includes(a.id)
                                    ? p.filter((x) => x !== a.id)
                                    : [...p, a.id],
                                )
                              }
                            >
                              {isPinned ? "Pinned in Dock ✓" : "Pin to Dock"}
                            </button>
                            <button
                              className="wd-iconbtn"
                              title="Open in PC Taskbar / Mac Dock window"
                              onClick={() =>
                                openAndDockToOSTaskbar(() => openApp(a.id))
                              }
                            >
                              <MonitorUp size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
