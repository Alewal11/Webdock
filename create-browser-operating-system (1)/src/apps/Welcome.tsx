import { useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  Clock3,
  Command,
  FolderClock,
  Grid2X2,
  House,
  LayoutGrid,
  LockKeyhole,
  Palette,
  Search,
  Settings,
  Sparkles,
  Plus,
} from "lucide-react";
import { APP_LIST, APP_META } from "../os/appMeta";
import { AppIcon, DockMark, FileIcon } from "../os/icons";
import {
  openApp,
  setPanel,
  useOS,
  useSettings,
  type AppProps,
} from "../os/store";
import { basename, HOME, getNode } from "../os/fs";
import { openPath } from "../os/open";
import { GOOGLE_APPS, launchGoogleApp } from "../os/catalog";
import { Laptop, Monitor, ShoppingBag } from "lucide-react";

export default function Welcome({ props }: AppProps) {
  const [page, setPage] = useState(props.page || "home");
  const [query, setQuery] = useState("");
  const { userName } = useSettings();
  const recents = useOS((s) => s.recents);
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const files = [
    ...new Set([
      ...recents,
      `${HOME}/Documents/Welcome to Web Dock.md`,
      `${HOME}/Documents/notes.txt`,
    ]),
  ]
    .filter((p) => getNode(p))
    .slice(0, 3);
  const nav = (
    id: string,
    label: string,
    Icon: typeof House,
    click?: () => void,
  ) => (
    <button
      key={id}
      className={`wd-nav ${page === id ? "active" : ""}`}
      onClick={click || (() => setPage(id))}
    >
      <Icon size={15} />
      <span className="nav-text">{label}</span>
    </button>
  );
  return (
    <div className="flex h-full">
      <aside className="wd-sidebar">
        <button
          className="mb-5 flex items-center gap-2.5 px-3 text-[13px] font-semibold tracking-[-.4px]"
          onClick={() => setPage("home")}
        >
          <span className="text-accent">
            <DockMark size={23} />
          </span>
          <span className="nav-text">Web Dock</span>
        </button>
        {nav("home", "Overview", House)}
        {nav("appstore", "App Store", ShoppingBag, () => openApp("appstore"))}
        {nav("apps", "Applications", LayoutGrid)}
        {nav("recent", "Recent files", FolderClock)}
        <div className="wd-sidebar-label">YOUR WORKSPACE</div>
        {nav("hostfiles", "Computer Files", Laptop, () =>
          openApp("files", { path: "/mnt/host" }),
        )}
        {nav("hostwin", "PC / Mac Windows", Monitor, () =>
          openApp("hostwindows"),
        )}
        {nav("craft", "ArtCraft Suite", Sparkles, () => openApp("artcraft"))}
        {nav("google", "Google Apps", Grid2X2)}
        <div className="wd-sidebar-label">MAKE IT YOURS</div>
        {nav("personal", "Personalization", Palette, () =>
          openApp("settings", { tab: "personalization" }),
        )}
        {nav("settings", "System Settings", Settings, () =>
          openApp("settings"),
        )}
        <div className="mt-auto border-t border-line pt-4 sidebar-profile">
          <button
            className="flex w-full items-center gap-2.5 px-2 text-left"
            onClick={() => openApp("settings", { tab: "account" })}
          >
            <div className="grid size-8 place-items-center rounded-full bg-[#ddd5ed] text-[12px] font-semibold text-[#7f659b]">
              {userName.slice(0, 1)}
            </div>
            <div className="flex-1">
              <div className="text-[11px] font-semibold">{userName}</div>
              <div className="mt-0.5 text-[9px] text-muted">
                Local workspace
              </div>
            </div>
            <ChevronRight size={12} className="text-muted" />
          </button>
        </div>
      </aside>
      <main className="welcome-body">
        <div className="flex items-center justify-between">
          <span className="welcome-greeting">
            {greeting}, {userName}.
          </span>
          <button
            onClick={() => setPanel("spotlight")}
            className="wd-iconbtn"
            aria-label="Search Web Dock"
          >
            <Search size={16} />
          </button>
        </div>
        {page === "home" ? (
          <>
            <div className="mt-1">
              <h1 className="text-[39px] font-semibold leading-[1.2] tracking-[-1.9px]">
                Welcome to <span className="text-accent">Web Dock.</span>
              </h1>
              <p className="mt-2 text-[11px] text-muted">
                A familiar place. A little more possibility.
              </p>
            </div>
            <section className="welcome-banner">
              <svg className="welcome-orbit" viewBox="0 0 260 180" fill="none">
                <defs>
                  <linearGradient id="orb" x2="1" y2="1">
                    <stop stopColor="#ded0f2" />
                    <stop offset="1" stopColor="#a18bc6" />
                  </linearGradient>
                </defs>
                <circle cx="178" cy="89" r="65" fill="url(#orb)" />
                <circle cx="178" cy="89" r="48" fill="#e8ddf3" />
                <ellipse
                  cx="178"
                  cy="89"
                  rx="110"
                  ry="31"
                  stroke="#947bb9"
                  strokeWidth="1.2"
                  transform="rotate(-35 178 89)"
                />
                <ellipse
                  cx="178"
                  cy="89"
                  rx="106"
                  ry="36"
                  stroke="#baa7d2"
                  strokeWidth="1.2"
                  transform="rotate(35 178 89)"
                />
                <circle cx="97" cy="122" r="9" fill="#faf7ff" />
                <circle cx="228" cy="52" r="5" fill="#947ab9" />
                <path
                  d="M66 39h10m-5-5v10M230 145h10m-5-5v10"
                  stroke="#a48bbf"
                  strokeWidth="1.4"
                />
              </svg>
              <div className="relative z-[1]">
                <div className="mb-2 text-[9px] font-semibold tracking-[1.5px] text-[#8a769f]">
                  YOUR DESKTOP, ANYWHERE
                </div>
                <h2 className="text-[25px] font-semibold leading-[1.2] tracking-[-.9px]">
                  Everything you need.
                  <br />
                  Room to make it yours.
                </h2>
                <button
                  className="wd-primary mt-4"
                  onClick={() => setPanel("start")}
                >
                  Explore your apps <ArrowRight size={12} />
                </button>
              </div>
            </section>
            <div className="flex items-center justify-between">
              <h2 className="wd-section-label">A good place to start</h2>
              <button
                className="flex items-center gap-1 text-[10px] text-muted hover:text-accent"
                onClick={() => setPage("apps")}
              >
                All apps <ChevronRight size={11} />
              </button>
            </div>
            <div className="quick-apps">
              {[
                "files",
                "appstore",
                "hostwindows",
                "browser",
                "artcraft",
                "terminal",
              ].map((id) => (
                <button
                  key={id}
                  className="quick-app"
                  onClick={() => openApp(id)}
                >
                  <AppIcon appId={id} size={41} />
                  <span>{APP_META[id].name}</span>
                </button>
              ))}
            </div>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="wd-section-label">Pick up where you left off</h2>
              <Clock3 size={12} className="text-muted" />
            </div>
            <div>
              {files.slice(0, 2).map((p, i) => (
                <button
                  key={p}
                  onClick={() => openPath(p)}
                  className="flex w-full items-center gap-3 border-b border-line py-2.5 text-left hover:bg-surface-2"
                >
                  <FileIcon name={p} size={25} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-medium">
                      {basename(p)}
                    </span>
                    <span className="mt-0.5 block text-[9px] text-muted">
                      Documents
                    </span>
                  </span>
                  <span className="text-[9px] text-muted">
                    {i === 0 ? "Getting started" : "Just now"}
                  </span>
                  <ChevronRight size={12} className="text-muted" />
                </button>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between text-[9px] text-muted">
              <span className="flex items-center gap-1.5">
                <LockKeyhole size={10} /> Your space. Saved on this device.
              </span>
              <button
                className="flex items-center gap-1.5 hover:text-accent"
                onClick={() => setPanel("spotlight")}
              >
                <Command size={10} />
                <kbd className="rounded border border-line px-1">K</kbd> to find
                anything
              </button>
            </div>
          </>
        ) : page === "google" ? (
          <>
            <h1 className="wd-heading mt-2">Google, inside Web Dock.</h1>
            <p className="mb-7 mt-2 text-[11px] text-muted">
              Google apps open inside Web Dock windows by default. You will only be prompted if you choose to pop out an external window.
            </p>
            <div className="grid grid-cols-3 gap-5">
              {GOOGLE_APPS.map((g) => (
                <button
                  key={g.id}
                  onClick={() => launchGoogleApp(g.id)}
                  className="quick-app"
                >
                  <div
                    className="grid size-12 place-items-center rounded-xl text-[22px] font-semibold shadow-sm"
                    style={{ color: g.color, background: `${g.color}15` }}
                  >
                    {g.letter}
                  </div>
                  <span className="flex items-center gap-1">
                    {g.name}
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : page === "recent" ? (
          <>
            <h1 className="wd-heading">Recent files</h1>
            <div className="mt-6">
              {files.map((p) => (
                <button
                  key={p}
                  className="palette-item hover:bg-surface-2"
                  onClick={() => openPath(p)}
                >
                  <FileIcon name={p} size={27} />
                  <span className="text-[12px]">{basename(p)}</span>
                </button>
              ))}
            </div>
            <button
              className="wd-secondary mt-6"
              onClick={() => openApp("files")}
            >
              Open Finder <ArrowRight size={12} />
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <h1 className="wd-heading">Applications</h1>
              <button
                className="wd-iconbtn"
                title="Add a web app"
                onClick={() => setPanel("start")}
              >
                <Plus size={16} />
              </button>
            </div>
            <input
              className="wd-input my-5 w-full"
              placeholder="Find an application..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {APP_LIST.filter(
                (a) =>
                  !a.hidden &&
                  `${a.name} ${a.keywords}`
                    .toLowerCase()
                    .includes(query.toLowerCase()),
              ).map((a) => (
                <button
                  className="quick-app"
                  key={a.id}
                  onClick={() => openApp(a.id)}
                >
                  <AppIcon appId={a.id} size={47} />
                  <span>{a.name}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
