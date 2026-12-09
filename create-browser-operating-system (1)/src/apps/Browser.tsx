import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ExternalLink,
  FileText,
  Globe,
  Home,
  LockKeyhole,
  Play,
  Plus,
  RotateCw,
  Search,
  Star,
  X,
} from "lucide-react";
import {
  ask,
  notify,
  openApp,
  setWindowTitle,
  useSettings,
  type AppProps,
} from "../os/store";
import { basename, getNode, HOME, uniqueName, useFS, writeFile } from "../os/fs";
import { usePersistent, safeURL } from "../os/persist";
import { AppIcon } from "../os/icons";
import {
  GOOGLE_APPS,
  launchGoogleApp,
  promptExternalPopup,
} from "../os/catalog";
import { useAppCommands } from "../os/appCommands";

export const NEW_TAB = "webdock://newtab";

interface Tab {
  id: string;
  history: string[];
  index: number;
}
interface BookmarkItem {
  title: string;
  url: string;
}

function title(url: string) {
  if (url === NEW_TAB) return "New tab";
  if (url.startsWith("webdock://search?q=")) {
    return `${decodeURIComponent(url.slice("webdock://search?q=".length))} - Search`;
  }
  if (url.startsWith("file://")) return basename(url.slice(7));
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function address(input: string) {
  const text = input.trim();
  if (!text || text === NEW_TAB) return NEW_TAB;
  if (text.startsWith("webdock://") || text.startsWith("file:///")) return text;
  if (safeURL(text)) return text;
  if (/^[\w-]+(?:\.[\w-]+)+(?:[/:?#].*)?$/.test(text)) return `https://${text}`;
  return `webdock://search?q=${encodeURIComponent(text)}`;
}

function extractYouTubeEmbed(input: string): string | null {
  const v = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(v)) {
    return `https://www.youtube-nocookie.com/embed/${v}`;
  }
  try {
    const u = new URL(v);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.slice(1).split("/")[0];
      if (id) return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    if (u.hostname.includes("youtube.com")) {
      const id = u.searchParams.get("v");
      if (id) return `https://www.youtube-nocookie.com/embed/${id}`;
      if (u.pathname.startsWith("/embed/")) return v;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function InDockSearch({
  query,
  onNavigate,
}: {
  query: string;
  onNavigate: (url: string) => void;
}) {
  const { wifi } = useSettings();
  const [hits, setHits] = useState<
    { title: string; snippet: string; pageid: number }[]
  >([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!wifi || !query.trim()) return;
    let cancelled = false;
    setLoading(true);
    fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=8&format=json&origin=*`,
    )
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) {
          setHits(data?.query?.search || []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query, wifi]);

  const stripHtml = (html: string) =>
    new DOMParser().parseFromString(html, "text/html").body.textContent || "";

  return (
    <div className="h-full overflow-y-auto bg-surface p-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-accent">
              Web Dock Search
            </div>
            <h2 className="text-xl font-semibold text-fg">
              Results for “{query}”
            </h2>
          </div>
          <button
            className="wd-secondary"
            onClick={() =>
              void promptExternalPopup(
                `https://www.google.com/search?q=${encodeURIComponent(query)}`,
                `Google Search for "${query}"`,
              )
            }
          >
            Open on Google.com (Prompt) <ExternalLink size={11} />
          </button>
        </div>

        {loading && (
          <p className="py-6 text-[12px] text-muted">Searching knowledge base…</p>
        )}

        {!loading && hits.length === 0 && (
          <div className="rounded-xl border border-line bg-surface-2 p-5">
            <p className="text-[12px] text-fg">
              View “{query}” directly inside Web Dock or prompt to open Google Search in an external window.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                className="wd-primary"
                onClick={() =>
                  onNavigate(
                    `https://en.m.wikipedia.org/w/index.php?search=${encodeURIComponent(query)}`,
                  )
                }
              >
                Open Wikipedia in Web Dock
              </button>
              <button
                className="wd-secondary"
                onClick={() =>
                  void promptExternalPopup(
                    `https://www.google.com/search?q=${encodeURIComponent(query)}`,
                    "Google Search",
                  )
                }
              >
                Prompt External Google Search <ExternalLink size={11} />
              </button>
            </div>
          </div>
        )}

        <div className="space-y-4">
          {hits.map((h) => {
            const articleUrl = `https://en.m.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/ /g, "_"))}`;
            return (
              <div
                key={h.pageid}
                className="rounded-xl border border-line bg-surface-2/50 p-4 transition-colors hover:border-accent/40"
              >
                <div className="text-[10px] text-muted">{articleUrl}</div>
                <button
                  onClick={() => onNavigate(articleUrl)}
                  className="mt-0.5 text-left text-[15px] font-semibold text-accent hover:underline"
                >
                  {h.title}
                </button>
                <p className="mt-1 text-[12px] leading-relaxed text-fg/85">
                  {stripHtml(h.snippet)}…
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function WebFrame({
  url,
  local = false,
  titleLabel,
}: {
  url: string;
  local?: boolean;
  titleLabel?: string;
}) {
  const { wifi } = useSettings();
  const [loading, setLoading] = useState(true);
  const [slow, setSlow] = useState(false);
  useFS();
  const n = local ? getNode(decodeURIComponent(url.slice(7))) : null;
  useEffect(() => {
    setLoading(true);
    setSlow(false);
    const t = setTimeout(() => {
      setSlow(true);
      setLoading(false);
    }, 6500);
    return () => clearTimeout(t);
  }, [url]);
  if (!local && !wifi)
    return (
      <div className="grid h-full place-items-center bg-surface p-8 text-center">
        <div>
          <Globe size={37} className="mx-auto mb-4 text-muted" />
          <h2 className="text-xl font-medium">A moment offline.</h2>
          <p className="mt-2 text-[12px] text-muted">
            Turn on Wi-Fi in Control Center to resume web browsing.
          </p>
        </div>
      </div>
    );
  if (local && n?.type !== "file")
    return (
      <div className="p-8 text-sm text-muted">
        This file is not on your virtual drive.
      </div>
    );
  return (
    <div className="relative flex h-full flex-col bg-white">
      {loading && (
        <div className="absolute left-0 right-0 top-0 z-10 h-0.5 animate-pulse bg-accent" />
      )}
      <iframe
        title={`Web content: ${titleLabel || title(url)}`}
        src={local ? undefined : url}
        srcDoc={local && n?.type === "file" ? n.content : undefined}
        onLoad={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          setSlow(true);
        }}
        sandbox={
          local
            ? "allow-scripts allow-forms allow-modals"
            : "allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads"
        }
        allow="fullscreen; autoplay; clipboard-read; clipboard-write; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        className="min-h-0 w-full flex-1 border-0 bg-white"
      />
      {!local && (
        <div className="flex shrink-0 items-center gap-3 border-t border-line bg-surface-2 px-4 py-2 text-[10px]">
          <span className="flex-1 leading-4 text-muted">
            {slow
              ? "If this site restricts iframe sign-in, you can stay in Web Dock or confirm opening an external window."
              : "Running inside Web Dock window. External popups require your confirmation."}
          </span>
          <button
            onClick={() =>
              void promptExternalPopup(url, titleLabel || title(url))
            }
            className="flex shrink-0 items-center gap-1.5 font-medium text-accent hover:underline"
          >
            Open in external window (Prompt) <ExternalLink size={11} />
          </button>
        </div>
      )}
    </div>
  );
}

export default function Browser({ winId, props }: AppProps) {
  const initial = props.url ? address(props.url) : NEW_TAB;
  const [tabs, setTabs] = useState<Tab[]>([
    { id: "first", history: [initial], index: 0 },
  ]);
  const [active, setActive] = useState("first");
  const current = tabs.find((t) => t.id === active)!;
  const url = current.history[current.index];
  const [input, setInput] = useState("");
  const [reload, setReload] = useState(0);
  const [manager, setManager] = useState(false);
  const [bookmarks, setBookmarks] = usePersistent<BookmarkItem[]>("bookmarks", [
    { title: "Wikipedia", url: "https://en.m.wikipedia.org/wiki/Main_Page" },
    { title: "ArtCraft", url: "https://getartcraft.com/apps" },
    { title: "Hello, Web Dock", url: `file://${HOME}/Documents/sample.html` },
  ]);
  const omnibox = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setInput(url === NEW_TAB ? "" : url);
    setWindowTitle(winId, `${title(url)} - Chrome`);
  }, [url, winId]);
  const update = (patch: Partial<Tab>) =>
    setTabs((ts) => ts.map((t) => (t.id === active ? { ...t, ...patch } : t)));
  const go = (raw: string) => {
    const target = address(raw);
    if (target === url) {
      setReload((n) => n + 1);
      return;
    }
    update({
      history: [...current.history.slice(0, current.index + 1), target],
      index: current.index + 1,
    });
    omnibox.current?.blur();
  };
  const newTab = () => {
    const id = `tab-${Date.now()}`;
    setTabs((t) => [...t, { id, history: [NEW_TAB], index: 0 }]);
    setActive(id);
    setTimeout(() => omnibox.current?.focus(), 50);
  };
  const closeTab = (id: string) => {
    if (tabs.length === 1) {
      update({ history: [NEW_TAB], index: 0 });
      return;
    }
    const left = tabs.filter((t) => t.id !== id);
    setTabs(left);
    if (active === id)
      setActive(left[Math.max(0, tabs.findIndex((t) => t.id === id) - 1)].id);
  };
  const starred = bookmarks.some((b) => b.url === url);
  const toggleBookmark = () => {
    if (url === NEW_TAB) return;
    setBookmarks((b) =>
      starred
        ? b.filter((v) => v.url !== url)
        : [...b, { title: title(url), url }],
    );
  };
  useAppCommands(winId, "browser", (cmd, payload) => {
    if (cmd === "new-tab") newTab();
    else if (cmd === "reload") setReload((n) => n + 1);
    else if (cmd === "navigate" && typeof payload === "string") go(payload);
  });
  return (
    <div
      className="flex h-full flex-col"
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") {
          e.preventDefault();
          omnibox.current?.focus();
          omnibox.current?.select();
        }
      }}
    >
      <div className="flex h-9 shrink-0 items-center gap-1 overflow-x-auto bg-surface-2 px-2 pt-1">
        {tabs.map((t) => (
          <div
            key={t.id}
            className={`flex h-full max-w-44 shrink-0 items-center gap-2 rounded-t-lg px-3 text-[10px] ${active === t.id ? "bg-surface" : "text-muted hover:bg-surface-3"}`}
          >
            <button
              className="flex items-center gap-2 truncate"
              onClick={() => setActive(t.id)}
            >
              <Globe size={11} />
              <span className="truncate">{title(t.history[t.index])}</span>
            </button>
            <button
              aria-label="Close browser tab"
              onClick={() => closeTab(t.id)}
            >
              <X size={10} />
            </button>
          </div>
        ))}
        <button className="wd-iconbtn" title="New browser tab" onClick={newTab}>
          <Plus size={15} />
        </button>
      </div>
      <div className="flex shrink-0 items-center gap-1 border-b border-line px-2 py-2">
        <button
          className="wd-iconbtn"
          title="Back"
          disabled={!current.index}
          onClick={() => update({ index: current.index - 1 })}
        >
          <ArrowLeft size={15} />
        </button>
        <button
          className="wd-iconbtn"
          title="Forward"
          disabled={current.index >= current.history.length - 1}
          onClick={() => update({ index: current.index + 1 })}
        >
          <ArrowRight size={15} />
        </button>
        <button
          className="wd-iconbtn"
          title="Reload"
          onClick={() => setReload((n) => n + 1)}
        >
          <RotateCw size={14} />
        </button>
        <button className="wd-iconbtn" title="Home" onClick={() => go(NEW_TAB)}>
          <Home size={14} />
        </button>
        <form
          className="mx-1 flex min-w-0 flex-1 items-center gap-2 rounded-full bg-surface-2 px-3"
          onSubmit={(e) => {
            e.preventDefault();
            go(input);
          }}
        >
          <LockKeyhole size={11} className="text-muted" />
          <input
            ref={omnibox}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onFocus={(e) => e.target.select()}
            className="w-full min-w-0 bg-transparent py-2 text-[11px] outline-none"
            spellCheck={false}
            placeholder="Search inside Web Dock or type a URL"
          />
          <button
            type="button"
            title="Bookmark page"
            className={starred ? "text-amber-500" : "text-muted"}
            onClick={toggleBookmark}
          >
            <Star size={14} fill={starred ? "currentColor" : "none"} />
          </button>
        </form>
        <button
          className="wd-iconbtn"
          title="Bookmarks"
          onClick={() => setManager(!manager)}
        >
          <Bookmark size={15} />
        </button>
        {safeURL(url) && (
          <button
            className="wd-iconbtn"
            onClick={() => void promptExternalPopup(url, title(url))}
            title="Prompt to open in external browser tab"
          >
            <ExternalLink size={14} />
          </button>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-line px-3 py-1">
        {bookmarks.map((b) => (
          <button
            key={b.url}
            className="flex shrink-0 items-center gap-1.5 rounded px-2 py-1 text-[9px] text-muted hover:bg-surface-2"
            onClick={() => go(b.url)}
          >
            <span className="size-1.5 rounded-full bg-accent/50" />
            {b.title}
          </button>
        ))}
      </div>
      <div className="relative min-h-0 flex-1">
        {url === NEW_TAB ? (
          <div className="flex h-full flex-col items-center justify-center overflow-auto bg-[radial-gradient(ellipse_at_50%_30%,var(--surface-2),var(--surface))] px-8">
            <AppIcon appId="browser" size={66} />
            <h1 className="mb-2 mt-5 text-3xl font-medium tracking-[-1px]">
              A world of possibility.
            </h1>
            <p className="mb-7 text-[12px] text-muted">
              Search and open web apps directly inside Web Dock.
            </p>
            <form
              className="flex w-full max-w-lg items-center gap-3 rounded-full border border-line bg-surface px-5 py-3.5 shadow-sm"
              onSubmit={(e) => {
                e.preventDefault();
                const value = new FormData(e.currentTarget).get(
                  "search",
                ) as string;
                go(address(value));
              }}
            >
              <Search size={18} className="text-muted" />
              <input
                name="search"
                placeholder="Search inside Web Dock or enter an address"
                className="min-w-0 flex-1 bg-transparent text-[13px] outline-none"
              />
              <button type="submit">
                <ArrowRight size={16} className="text-accent" />
              </button>
            </form>
            <div className="mt-8 grid grid-cols-5 gap-5">
              {GOOGLE_APPS.slice(0, 5).map((g) => (
                <button
                  key={g.id}
                  className="flex flex-col items-center gap-2"
                  onClick={() => launchGoogleApp(g.id)}
                >
                  <span
                    className="grid size-11 place-items-center rounded-xl bg-surface text-lg font-semibold shadow-sm transition-transform hover:scale-105"
                    style={{ color: g.color }}
                  >
                    {g.letter}
                  </span>
                  <span className="text-[9px] text-muted">{g.name}</span>
                </button>
              ))}
            </div>
            <p className="mt-9 max-w-md text-center text-[9px] leading-5 text-muted">
              Google apps and web apps open inside Web Dock windows by default.
              <br />
              You will always be prompted before opening an external OS window.
            </p>
          </div>
        ) : url.startsWith("webdock://search?q=") ? (
          <InDockSearch
            key={url + reload}
            query={decodeURIComponent(url.slice("webdock://search?q=".length))}
            onNavigate={go}
          />
        ) : (
          <WebFrame
            key={`${active}-${url}-${reload}`}
            url={url}
            local={url.startsWith("file://")}
          />
        )}
        {manager && (
          <div className="glass-strong absolute right-3 top-3 z-10 w-72 rounded-xl border border-line p-4 shadow-xl">
            <div className="mb-3 flex justify-between text-[12px] font-semibold">
              Bookmarks{" "}
              <button onClick={() => setManager(false)}>
                <X size={14} />
              </button>
            </div>
            {bookmarks.map((b) => (
              <div key={b.url} className="mb-2 flex items-center gap-2">
                <button
                  onClick={() => {
                    go(b.url);
                    setManager(false);
                  }}
                  className="min-w-0 flex-1 truncate text-left text-[11px] text-muted"
                >
                  {b.title}
                </button>
                <button
                  aria-label={`Remove ${b.title}`}
                  onClick={() =>
                    setBookmarks((bs) => bs.filter((v) => v.url !== b.url))
                  }
                >
                  <X size={11} />
                </button>
              </div>
            ))}
            <button
              className="wd-secondary mt-2 w-full"
              onClick={async () => {
                const link = await ask.prompt("Add bookmark", "https://");
                if (link && safeURL(link))
                  setBookmarks((b) => [
                    ...b,
                    { title: title(link), url: link },
                  ]);
              }}
            >
              Add bookmark
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const YOUTUBE_PRESETS = [
  {
    title: "Lofi Hip Hop Radio",
    embed: "https://www.youtube-nocookie.com/embed/jfKfPfyJRdk",
  },
  {
    title: "NASA Live Earth Views",
    embed: "https://www.youtube-nocookie.com/embed/21X5lGlDOfg",
  },
  {
    title: "Synthwave Chill Mix",
    embed: "https://www.youtube-nocookie.com/embed/4xDzrJKXOOY",
  },
];

export function WebApp({ winId, props }: AppProps) {
  const [reload, setReload] = useState(0);
  const [liveUrl, setLiveUrl] = useState<string>(props.url || "https://example.com");
  const [urlInput, setUrlInput] = useState<string>(props.url || "");
  const [workspaceMode, setWorkspaceMode] = useState<"embed" | "workspace">("embed");
  const [draftText, setDraftText] = usePersistent<string>(
    `webapp.draft.${props.googleId || props.title || "default"}`,
    `# ${props.title || "Workspace"}\n\nDraft notes, documents, or data right inside Web Dock, or paste an embeddable link in the address bar above.`,
  );
  const show = !props.requiresHost;

  useEffect(() => {
    if (props.url) {
      setLiveUrl(props.url);
      setUrlInput(props.url);
    }
  }, [props.url]);

  useEffect(
    () => setWindowTitle(winId, props.title || "Web App"),
    [winId, props.title],
  );
  useAppCommands(winId, "webapp", (cmd, payload) => {
    if (cmd === "reload") setReload((n) => n + 1);
    else if (cmd === "toggle-workspace")
      setWorkspaceMode((m) => (m === "embed" ? "workspace" : "embed"));
    else if (cmd === "navigate" && typeof payload === "string") {
      setLiveUrl(payload);
      setUrlInput(payload);
    }
  });

  const onAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (props.googleId === "youtube") {
      const yt = extractYouTubeEmbed(urlInput);
      if (yt) {
        setLiveUrl(yt);
        return;
      }
    }
    if (props.googleId === "gmaps" && !urlInput.startsWith("http")) {
      setLiveUrl(
        `https://maps.google.com/maps?q=${encodeURIComponent(urlInput)}&t=&z=12&ie=UTF8&iwloc=&output=embed`,
      );
      return;
    }
    const safe = safeURL(urlInput);
    if (safe) setLiveUrl(safe);
  };

  const saveDraftToDrive = () => {
    const ext = props.googleId === "sheets" ? "csv" : "md";
    const fileName = uniqueName(
      `${HOME}/Documents`,
      `${(props.title || "Document").replace(/\s+/g, "-")}.${ext}`,
    );
    const fullPath = `${HOME}/Documents/${fileName}`;
    writeFile(fullPath, draftText);
    notify("Saved to Documents", `${fileName} saved in Web Dock Finder.`, "files");
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface-2 px-3 py-2">
        <form onSubmit={onAddressSubmit} className="flex min-w-0 flex-1 items-center gap-2">
          <input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder={
              props.googleId === "youtube"
                ? "Paste a YouTube video URL or 11-char ID to play in Web Dock…"
                : props.googleId === "gmaps"
                  ? "Type a city or address to view map in Web Dock…"
                  : "Enter URL or embed link…"
            }
            className="wd-input flex-1 !py-1.5 text-[11px]"
          />
          <button type="submit" className="wd-secondary !py-1.5">
            Load in Dock
          </button>
        </form>

        {props.googleId &&
          !["youtube", "gmaps"].includes(props.googleId) && (
            <button
              className={`wd-secondary !py-1.5 ${workspaceMode === "workspace" ? "!border-accent !text-accent" : ""}`}
              onClick={() =>
                setWorkspaceMode((m) => (m === "embed" ? "workspace" : "embed"))
              }
              title="Toggle built-in local workspace editor"
            >
              <FileText size={12} />
              {workspaceMode === "workspace" ? "Live Embed" : "In-Dock Editor"}
            </button>
          )}

        <button
          className="wd-iconbtn"
          title="Reload app"
          onClick={() => setReload((n) => n + 1)}
        >
          <RotateCw size={13} />
        </button>
        <button
          className="wd-secondary !py-1.5"
          onClick={() =>
            void promptExternalPopup(
              props.externalUrl || liveUrl,
              props.title || "Web App",
            )
          }
        >
          Pop out (Prompt) <ExternalLink size={11} />
        </button>
        {props.craft && (
          <button
            className="wd-iconbtn"
            title="Configure app URL"
            onClick={() => openApp("settings", { tab: "apps" })}
          >
            <Globe size={14} />
          </button>
        )}
      </div>

      {props.googleId === "youtube" && (
        <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-line bg-surface px-3 py-1.5 text-[10px]">
          <span className="font-medium text-muted">In-Dock Channels:</span>
          {YOUTUBE_PRESETS.map((p) => (
            <button
              key={p.embed}
              onClick={() => {
                setLiveUrl(p.embed);
                setUrlInput(p.embed);
              }}
              className="flex shrink-0 items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-fg hover:bg-accent/15 hover:text-accent"
            >
              <Play size={10} /> {p.title}
            </button>
          ))}
        </div>
      )}

      {workspaceMode === "workspace" ? (
        <div className="flex min-h-0 flex-1 flex-col bg-surface p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <div className="text-[12px] font-semibold text-fg">
                {props.title} — Local In-Dock Workspace
              </div>
              <div className="text-[10px] text-muted">
                Work directly inside Web Dock and save to your virtual or mounted computer drive.
              </div>
            </div>
            <div className="flex gap-2">
              <button className="wd-primary" onClick={saveDraftToDrive}>
                Save to Finder Documents
              </button>
              <button
                className="wd-secondary"
                onClick={() => openApp("notepad")}
              >
                Open in TextEdit
              </button>
            </div>
          </div>
          <textarea
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            className="min-h-0 flex-1 resize-none rounded-xl border border-line bg-surface-2 p-4 font-mono text-[13px] leading-relaxed text-fg outline-none focus:border-accent"
          />
        </div>
      ) : show ? (
        <div className="min-h-0 flex-1">
          <WebFrame
            key={`${liveUrl}-${reload}`}
            url={liveUrl}
            titleLabel={props.title}
          />
        </div>
      ) : (
        <div className="grid flex-1 place-items-center p-8 text-center">
          <div className="max-w-md">
            <h2 className="text-2xl font-medium">
              A little setup for {props.title}.
            </h2>
            <p className="my-4 text-[12px] leading-6 text-muted">
              This project is verified, but a hosted browser build has not been
              verified here. FilmCraft officially lists native builds; some
              newer apps publish WebAssembly packages for self-hosting. Set a
              compatible browser URL in System Settings, or visit the project
              site.
            </p>
            <button
              className="wd-primary mr-2"
              onClick={() => openApp("settings", { tab: "apps" })}
            >
              Configure host
            </button>
            <button
              className="wd-secondary"
              onClick={() =>
                void promptExternalPopup(
                  `https://getartcraft.com/apps/${props.craft}`,
                  props.title,
                )
              }
            >
              Visit project website
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
