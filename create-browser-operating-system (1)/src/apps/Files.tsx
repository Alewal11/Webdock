import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ClipboardPaste,
  Copy,
  Columns3,
  SquareTerminal,
  Download,
  ExternalLink,
  FilePlus,
  FileText,
  FolderPlus,
  HardDrive,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Monitor,
  Music,
  FolderSync,
  Laptop,
  Pencil,
  RefreshCw,
  Scissors,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import {
  ask,
  openApp,
  useSettings,
  setSettings,
  setWindowTitle,
  showMenu,
  type AppProps,
} from "../os/store";
import {
  HOST_MOUNT,
  importHostFilesList,
  mountHostDirectory,
  reconnectSavedHostDirectory,
  refreshHostMounts,
  unmountHostFolder,
  useHostFS,
} from "../os/hostFS";
import {
  basename,
  dirname,
  extname,
  formatSize,
  getNode,
  HOME,
  IMAGE_EXT,
  isDir,
  join,
  listDir,
  mkdir,
  move,
  remove,
  sizeOf,
  transferInto,
  uniqueName,
  useFS,
  writeFile,
  type DirEntry,
} from "../os/fs";
import { EntryIcon } from "../os/icons";
import { openPath } from "../os/open";
import { useDoubleTap } from "../os/useTap";
import { useAppCommands } from "../os/appCommands";
import { cn } from "../utils/cn";

let clip: { paths: string[]; cut: boolean } | null = null;

const PLACES = [
  { name: "Home", path: HOME, icon: Home },
  { name: "My Computer", path: HOST_MOUNT, icon: Laptop },
  { name: "Desktop", path: HOME + "/Desktop", icon: Monitor },
  { name: "Documents", path: HOME + "/Documents", icon: FileText },
  { name: "Pictures", path: HOME + "/Pictures", icon: ImageIcon },
  { name: "Music", path: HOME + "/Music", icon: Music },
  { name: "Downloads", path: HOME + "/Downloads", icon: Download },
  { name: "Trash", path: HOME + "/.Trash", icon: Trash2 },
  { name: "File system", path: "/", icon: HardDrive },
];

const displayName = (name: string) =>
  extname(name) === "app" ? name.replace(/\.app$/, "") : name;
const typeLabel = (e: DirEntry) =>
  e.node.type === "dir"
    ? "Folder"
    : extname(e.name) === "app"
      ? "Shortcut"
      : extname(e.name)
        ? `${extname(e.name).toUpperCase()} file`
        : "File";

export default function Files({ winId, props }: AppProps) {
  useFS();
  const { layout } = useSettings();
  const [path0, setPath] = useState<string>(
    props.path && isDir(props.path) ? props.path : HOME,
  );
  const [hist, setHist] = useState<string[]>([path0]);
  const [hi, setHi] = useState(0);
  const [sel, setSel] = useState<string[]>([]);
  const [view, setView] = useState<"grid" | "list" | "columns">("grid");
  const [query, setQuery] = useState("");
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const anchor = useRef<string | null>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);
  const hostMounts = useHostFS((s) => s.mounts);
  const hostSyncing = useHostFS((s) => s.syncing);
  const savedHandleName = useHostFS((s) => s.savedHandleName);

  const path = isDir(path0) ? path0 : HOME;
  const allEntries = listDir(path).filter((e) => !e.name.startsWith("."));
  const columnPaths = [
    HOME,
    ...(path.startsWith(HOME + "/")
      ? path
          .slice(HOME.length + 1)
          .split("/")
          .map((_, i, a) => HOME + "/" + a.slice(0, i + 1).join("/"))
      : path === HOME
        ? []
        : [path]),
  ];
  const entries = query
    ? allEntries.filter((e) =>
        e.name.toLowerCase().includes(query.toLowerCase()),
      )
    : allEntries;

  useEffect(() => {
    setWindowTitle(
      winId,
      `${basename(path) === "/" ? "File system" : basename(path)} - ${layout === "mac" ? "Finder" : "File Explorer"}`,
    );
  }, [winId, path, layout]);

  const go = (p: string) => {
    if (!isDir(p)) return;
    setPath(p);
    setHist([...hist.slice(0, hi + 1), p]);
    setHi(hi + 1);
    setSel([]);
    setQuery("");
  };
  const back = () => {
    if (hi > 0) {
      setHi(hi - 1);
      setPath(hist[hi - 1]);
      setSel([]);
    }
  };
  const forward = () => {
    if (hi < hist.length - 1) {
      setHi(hi + 1);
      setPath(hist[hi + 1]);
      setSel([]);
    }
  };
  const up = () => path !== "/" && go(dirname(path));

  const open = (p: string) => (isDir(p) ? go(p) : openPath(p));

  const tap = useDoubleTap(open, (p, e) => {
    if (e.ctrlKey || e.metaKey)
      setSel((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p]));
    else if (e.shiftKey && anchor.current) {
      const a = entries.findIndex((x) => x.path === anchor.current);
      const b = entries.findIndex((x) => x.path === p);
      if (a >= 0 && b >= 0)
        setSel(
          entries.slice(Math.min(a, b), Math.max(a, b) + 1).map((x) => x.path),
        );
    } else {
      setSel([p]);
      anchor.current = p;
    }
  });

  const guard = (fn: () => void) => {
    try {
      fn();
    } catch (e) {
      void ask.alert("Something went wrong", (e as Error).message);
    }
  };

  const newFolder = async () => {
    const n = await ask.prompt("New folder", uniqueName(path, "New Folder"));
    if (n) guard(() => mkdir(join(path, n)));
  };
  const newFile = async () => {
    const n = await ask.prompt(
      "New text document",
      uniqueName(path, "New Document.txt"),
    );
    if (n)
      guard(() => {
        writeFile(join(path, n), "");
      });
  };
  const rename = async (p: string) => {
    const old = basename(p);
    const n = await ask.prompt("Rename", old);
    if (n && n !== old) guard(() => move(p, join(dirname(p), n)));
  };
  const del = async (paths: string[]) => {
    if (!paths.length) return;
    const label =
      paths.length === 1
        ? `“${displayName(basename(paths[0]))}”`
        : `${paths.length} items`;
    if (
      await ask.confirm(
        "Delete",
        path.startsWith(HOME + "/.Trash")
          ? `Permanently delete ${label}?`
          : `Move ${label} to Trash?`,
        path.startsWith(HOME + "/.Trash") ? "Delete" : "Move to Trash",
        true,
      )
    ) {
      guard(() =>
        paths.forEach((p) =>
          path.startsWith(HOME + "/.Trash")
            ? remove(p)
            : transferInto(p, HOME + "/.Trash", "move"),
        ),
      );
      setSel([]);
    }
  };
  const copySel = (paths: string[], cut: boolean) => {
    if (paths.length) clip = { paths, cut };
  };
  const paste = () => {
    if (!clip) return;
    const c = clip;
    guard(() =>
      c.paths.forEach((p) => transferInto(p, path, c.cut ? "move" : "copy")),
    );
    if (c.cut) clip = null;
  };

  const itemMenu = (e: React.MouseEvent, en: DirEntry) => {
    e.preventDefault();
    e.stopPropagation();
    const targets = sel.includes(en.path) ? sel : [en.path];
    if (!sel.includes(en.path)) setSel([en.path]);
    const isImg =
      en.node.type === "file" && IMAGE_EXT.includes(extname(en.name));
    showMenu(e.clientX, e.clientY, [
      {
        label: "Open",
        icon: <ExternalLink size={14} />,
        onClick: () => open(en.path),
      },
      {
        label: "Open in Terminal",
        icon: <SquareTerminal size={14} />,
        onClick: () =>
          openApp("terminal", {
            cwd: en.node.type === "dir" ? en.path : dirname(en.path),
          }),
      },
      ...(en.node.type === "file"
        ? [
            {
              label: "Edit in TextEdit",
              icon: <FileText size={14} />,
              onClick: () => openApp("notepad", { path: en.path }),
            },
          ]
        : []),
      ...(isImg
        ? [
            {
              label: "Set as wallpaper",
              icon: <ImageIcon size={14} />,
              onClick: () => setSettings({ wallpaper: "file:" + en.path }),
            },
          ]
        : []),
      { separator: true },
      {
        label: "Cut",
        icon: <Scissors size={14} />,
        hint: "Ctrl+X",
        onClick: () => copySel(targets, true),
      },
      {
        label: "Copy",
        icon: <Copy size={14} />,
        hint: "Ctrl+C",
        onClick: () => copySel(targets, false),
      },
      { separator: true },
      {
        label: "Rename",
        icon: <Pencil size={14} />,
        hint: "F2",
        disabled: targets.length > 1,
        onClick: () => void rename(en.path),
      },
      {
        label: "Delete",
        icon: <Trash2 size={14} />,
        hint: "Del",
        danger: true,
        onClick: () => void del(targets),
      },
    ]);
  };

  const bgMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setSel([]);
    showMenu(e.clientX, e.clientY, [
      {
        label: "Open Terminal Here",
        icon: <SquareTerminal size={14} />,
        onClick: () => openApp("terminal", { cwd: path }),
      },
      {
        label: "New folder",
        icon: <FolderPlus size={14} />,
        onClick: () => void newFolder(),
      },
      {
        label: "New text document",
        icon: <FilePlus size={14} />,
        onClick: () => void newFile(),
      },
      { separator: true },
      {
        label: "Paste",
        icon: <ClipboardPaste size={14} />,
        hint: "Ctrl+V",
        disabled: !clip,
        onClick: paste,
      },
      { separator: true },
      {
        label: view === "grid" ? "List view" : "Icon view",
        icon: view === "grid" ? <List size={14} /> : <LayoutGrid size={14} />,
        onClick: () =>
          setView(
            view === "grid" ? "list" : view === "list" ? "columns" : "grid",
          ),
      },
    ]);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement) return;
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === "Delete") void del(sel);
    else if (e.key === "F2" && sel.length === 1) void rename(sel[0]);
    else if (e.key === "Enter" && sel.length === 1) open(sel[0]);
    else if (e.key === "Backspace") up();
    else if (e.altKey && e.key === "ArrowLeft") back();
    else if (e.altKey && e.key === "ArrowRight") forward();
    else if (mod && e.key.toLowerCase() === "a") {
      e.preventDefault();
      setSel(entries.map((x) => x.path));
    } else if (mod && e.key.toLowerCase() === "c") copySel(sel, false);
    else if (mod && e.key.toLowerCase() === "x") copySel(sel, true);
    else if (mod && e.key.toLowerCase() === "v") paste();
  };

  /* drag & drop */
  const onDragStartItem = (e: React.DragEvent, en: DirEntry) => {
    const paths = sel.includes(en.path) ? sel : [en.path];
    e.dataTransfer.setData("text/webdock-path", paths.join("\n"));
    e.dataTransfer.effectAllowed = "move";
  };
  const dropInto = (e: React.DragEvent, target: string) => {
    setDropTarget(null);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      void importHostFilesList(
        e.dataTransfer.files,
        basename(target) === "/" ? "DroppedFiles" : basename(target),
      ).then((mounted) => {
        if (mounted) go(mounted);
      });
      return;
    }
    const raw = e.dataTransfer.getData("text/webdock-path");
    if (!raw) return;
    e.preventDefault();
    e.stopPropagation();
    guard(() =>
      raw.split("\n").forEach((p) => {
        if (dirname(p) !== target && p !== target)
          transferInto(p, target, "move");
      }),
    );
  };
  const dropProps = (target: string) => ({
    onDragOver: (e: React.DragEvent) => {
      if (
        e.dataTransfer.types.includes("text/webdock-path") ||
        e.dataTransfer.types.includes("Files")
      ) {
        e.preventDefault();
        e.stopPropagation();
        setDropTarget(target);
      }
    },
    onDragLeave: () => setDropTarget((t) => (t === target ? null : t)),
    onDrop: (e: React.DragEvent) => dropInto(e, target),
  });

  const handleMountComputerFolder = async () => {
    try {
      const mounted = await mountHostDirectory(folderInputRef.current);
      if (mounted) go(mounted);
    } catch (e) {
      void ask.alert("Could not mount folder", (e as Error).message);
    }
  };

  useAppCommands(winId, "files", (cmd, payload) => {
    if (cmd === "new-folder") void newFolder();
    else if (cmd === "new-file") void newFile();
    else if (cmd === "mount-host") void handleMountComputerFolder();
    else if (cmd === "import-files") filesInputRef.current?.click();
    else if (cmd === "view" && payload) setView(payload);
    else if (cmd === "go" && payload) go(payload);
  });

  const crumbs = path.split("/").filter(Boolean);
  const selSize = sel.reduce(
    (a, p) => a + (getNode(p) ? sizeOf(getNode(p)!) : 0),
    0,
  );

  const navBtn =
    "grid size-8 place-items-center rounded-md text-fg transition-colors hover:bg-surface-3 disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div
      className="@container flex h-full flex-col bg-surface outline-none"
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      {/* toolbar */}
      <div className="flex shrink-0 items-center gap-1 border-b border-line bg-surface-2 px-2 py-1.5">
        <button
          className={navBtn}
          onClick={() => void newFolder()}
          title="New folder"
        >
          <FolderPlus size={16} />
        </button>
        <button
          className={navBtn}
          onClick={() => void newFile()}
          title="New document"
        >
          <FilePlus size={16} />
        </button>
        <button
          className="flex h-8 items-center gap-1.5 rounded-md bg-accent/10 px-2.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent/20"
          onClick={() => void handleMountComputerFolder()}
          title="Mount a folder from your computer"
        >
          <Laptop size={14} />
          <span className="hidden @md:inline">Connect Computer Folder</span>
        </button>
        <button
          className={navBtn}
          onClick={() => filesInputRef.current?.click()}
          title="Import files from your computer"
        >
          <Upload size={15} />
        </button>
        <input
          ref={folderInputRef}
          type="file"
          multiple
          {...({ webkitdirectory: "", directory: "" } as any)}
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              void importHostFilesList(e.target.files).then((m) => m && go(m));
            }
            e.target.value = "";
          }}
        />
        <input
          ref={filesInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              void importHostFilesList(e.target.files, "ImportedFiles").then(
                (m) => m && go(m),
              );
            }
            e.target.value = "";
          }}
        />
        <button
          className={navBtn}
          disabled={hi === 0}
          onClick={back}
          title="Back"
        >
          <ArrowLeft size={16} />
        </button>
        <button
          className={navBtn}
          disabled={hi >= hist.length - 1}
          onClick={forward}
          title="Forward"
        >
          <ArrowRight size={16} />
        </button>
        <button
          className={navBtn}
          disabled={path === "/"}
          onClick={up}
          title="Up"
        >
          <ArrowUp size={16} />
        </button>
        <div className="mx-1 flex h-8 min-w-0 flex-1 items-center gap-0.5 overflow-hidden rounded-lg border border-line bg-surface px-2 text-[13px]">
          <button
            className="rounded px-1 text-muted hover:bg-surface-3 hover:text-fg"
            onClick={() => go("/")}
          >
            /
          </button>
          {crumbs.map((c, i) => {
            const p = "/" + crumbs.slice(0, i + 1).join("/");
            return (
              <span
                key={p}
                className="flex min-w-0 items-center gap-0.5"
                {...dropProps(p)}
              >
                <button
                  className={cn(
                    "truncate rounded px-1 hover:bg-surface-3",
                    dropTarget === p && "bg-accent/30",
                    i === crumbs.length - 1
                      ? "font-medium text-fg"
                      : "text-muted hover:text-fg",
                  )}
                  onClick={() => go(p)}
                >
                  {c}
                </button>
                {i < crumbs.length - 1 && <span className="text-muted">›</span>}
              </span>
            );
          })}
        </div>
        <div className="hidden h-8 w-40 items-center gap-1.5 rounded-lg border border-line bg-surface px-2 focus-within:border-accent @lg:flex">
          <Search size={14} className="text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-muted"
          />
        </div>
        <button
          className={navBtn}
          onClick={() =>
            setView(
              view === "grid" ? "list" : view === "list" ? "columns" : "grid",
            )
          }
          title={view === "grid" ? "List view" : "Icon view"}
        >
          {view === "grid" ? (
            <List size={16} />
          ) : view === "list" ? (
            <Columns3 size={16} />
          ) : (
            <LayoutGrid size={16} />
          )}
        </button>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* sidebar */}
        <div className="hidden w-48 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-line bg-surface-2/50 p-2 @xl:flex">
          <div className="px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
            Places
          </div>
          {PLACES.map((p) => (
            <button
              key={p.path}
              onClick={() => go(p.path)}
              {...dropProps(p.path)}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors hover:bg-surface-3",
                path === p.path && "bg-accent/20 font-medium",
                dropTarget === p.path && "bg-accent/40",
              )}
            >
              <p.icon size={15} className="text-accent" />
              {p.name}
            </button>
          ))}
          <div className="mt-3 flex items-center justify-between px-2 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
            <span>Computer Drives</span>
            <button
              onClick={() => void handleMountComputerFolder()}
              className="text-accent hover:underline"
              title="Mount computer folder"
            >
              + Mount
            </button>
          </div>
          {hostMounts.length === 0 ? (
            <button
              onClick={() => void handleMountComputerFolder()}
              className="mx-1 rounded-lg border border-dashed border-line p-2 text-left text-[11px] text-muted hover:border-accent/40 hover:text-fg"
            >
              Click to connect a folder from your PC or Mac
            </button>
          ) : (
            hostMounts.map((m) => (
              <div key={m.mountPath} className="group flex items-center">
                <button
                  onClick={() => go(m.mountPath)}
                  className={cn(
                    "flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] hover:bg-surface-3",
                    path.startsWith(m.mountPath) && "bg-accent/20 font-medium",
                  )}
                >
                  <FolderSync size={14} className="shrink-0 text-emerald-500" />
                  <span className="truncate">{m.name}</span>
                </button>
                <button
                  title="Unmount folder"
                  onClick={() => unmountHostFolder(m.mountPath)}
                  className="hidden px-1 text-muted hover:text-red-400 group-hover:block"
                >
                  ×
                </button>
              </div>
            ))
          )}
        </div>

        {/* content */}
        <div
          className={cn(
            "min-w-0 flex-1 overflow-auto",
            dropTarget === path && "bg-accent/10",
          )}
          onPointerDown={(e) => e.target === e.currentTarget && setSel([])}
          onContextMenu={bgMenu}
          {...dropProps(path)}
        >
          {path.startsWith(HOST_MOUNT) && (
            <div className="m-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/25 bg-accent/5 p-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-fg">
                  <Laptop size={16} className="text-accent" />
                  <span>Computer Filesystem Bridge ({path})</span>
                  {hostSyncing && (
                    <span className="text-[11px] text-accent">Syncing…</span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-muted">
                  Mount any folder from your Windows PC, Mac, or Linux machine to browse, open, and edit your real computer files inside Web Dock.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  className="wd-primary"
                  onClick={() => void handleMountComputerFolder()}
                >
                  <Laptop size={13} /> Connect Computer Folder
                </button>
                <button
                  className="wd-secondary"
                  onClick={() => filesInputRef.current?.click()}
                >
                  <Upload size={13} /> Import Files
                </button>
                {savedHandleName && (
                  <button
                    className="wd-secondary"
                    onClick={() =>
                      void reconnectSavedHostDirectory().then(
                        (m) => m && go(m),
                      )
                    }
                  >
                    Reconnect “{savedHandleName}”
                  </button>
                )}
                {hostMounts.length > 0 && (
                  <button
                    className="wd-iconbtn"
                    title="Rescan mounted computer folders"
                    onClick={() => void refreshHostMounts()}
                  >
                    <RefreshCw size={14} />
                  </button>
                )}
              </div>
            </div>
          )}
          {entries.length === 0 && (
            <div
              className="grid h-full place-items-center p-6 text-center text-[13px] text-muted"
              onPointerDown={() => setSel([])}
            >
              {query
                ? `No items match “${query}”`
                : "This folder is empty. Right-click to create something."}
            </div>
          )}

          {view === "columns" ? (
            <div className="flex h-full overflow-x-auto">
              {columnPaths.map((col, ci) => (
                <div
                  key={col}
                  className="w-52 shrink-0 overflow-y-auto border-r border-line p-2"
                >
                  <div className="mb-2 px-2 text-[10px] font-semibold text-muted">
                    {basename(col)}
                  </div>
                  {listDir(col)
                    .filter((e) => !e.name.startsWith("."))
                    .map((en) => (
                      <button
                        key={en.path}
                        onClick={() =>
                          en.node.type === "dir"
                            ? go(en.path)
                            : setSel([en.path])
                        }
                        onDoubleClick={() => open(en.path)}
                        onContextMenu={(e) => itemMenu(e, en)}
                        className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-[11px] ${columnPaths[ci + 1] === en.path || sel.includes(en.path) ? "bg-accent/15 text-accent" : "hover:bg-surface-2"}`}
                      >
                        <EntryIcon
                          name={en.name}
                          dir={en.node.type === "dir"}
                          size={19}
                        />
                        <span className="flex-1 truncate">
                          {displayName(en.name)}
                        </span>
                        {en.node.type === "dir" && (
                          <span className="text-muted">&rsaquo;</span>
                        )}
                      </button>
                    ))}
                </div>
              ))}
            </div>
          ) : view === "grid" ? (
            <div
              className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] content-start gap-1 p-3"
              onPointerDown={(e) => e.target === e.currentTarget && setSel([])}
            >
              {entries.map((en) => (
                <button
                  key={en.path}
                  draggable
                  onDragStart={(e) => onDragStartItem(e, en)}
                  onClick={(e) => tap(en.path, e)}
                  onContextMenu={(e) => itemMenu(e, en)}
                  {...(en.node.type === "dir" ? dropProps(en.path) : {})}
                  className={cn(
                    "flex flex-col items-center gap-1.5 rounded-lg border p-2 transition-colors",
                    sel.includes(en.path)
                      ? "border-accent/50 bg-accent/20"
                      : "border-transparent hover:bg-surface-2",
                    dropTarget === en.path && "border-accent bg-accent/30",
                  )}
                >
                  <EntryIcon
                    name={en.name}
                    dir={en.node.type === "dir"}
                    content={
                      en.node.type === "file" ? en.node.content : undefined
                    }
                    size={46}
                  />
                  <span className="line-clamp-2 w-full break-words text-center text-xs leading-tight text-fg">
                    {displayName(en.name)}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div
              className="p-2"
              onPointerDown={(e) => e.target === e.currentTarget && setSel([])}
            >
              <div className="grid grid-cols-[1fr_auto] gap-3 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted @lg:grid-cols-[1fr_150px_90px_80px]">
                <span>Name</span>
                <span className="hidden @lg:block">Modified</span>
                <span className="hidden @lg:block">Type</span>
                <span className="text-right">Size</span>
              </div>
              {entries.map((en) => (
                <button
                  key={en.path}
                  draggable
                  onDragStart={(e) => onDragStartItem(e, en)}
                  onClick={(e) => tap(en.path, e)}
                  onContextMenu={(e) => itemMenu(e, en)}
                  {...(en.node.type === "dir" ? dropProps(en.path) : {})}
                  className={cn(
                    "grid w-full grid-cols-[1fr_auto] items-center gap-3 rounded-md px-3 py-1.5 text-left text-[13px] @lg:grid-cols-[1fr_150px_90px_80px]",
                    sel.includes(en.path)
                      ? "bg-accent/20"
                      : "hover:bg-surface-2",
                    dropTarget === en.path && "bg-accent/30",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <EntryIcon
                      name={en.name}
                      dir={en.node.type === "dir"}
                      content={
                        en.node.type === "file" ? en.node.content : undefined
                      }
                      size={22}
                    />
                    <span className="truncate">{displayName(en.name)}</span>
                  </span>
                  <span className="hidden text-xs text-muted @lg:block">
                    {new Date(en.node.modified).toLocaleString([], {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                  <span className="hidden text-xs text-muted @lg:block">
                    {typeLabel(en)}
                  </span>
                  <span className="text-right text-xs tabular-nums text-muted">
                    {en.node.type === "file" ? formatSize(sizeOf(en.node)) : ""}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3 border-t border-line bg-surface-2 px-3 py-1 text-[11px] text-muted">
        <span>{entries.length} items</span>
        {sel.length > 0 && (
          <span>
            {sel.length} selected{selSize > 0 && ` · ${formatSize(selSize)}`}
          </span>
        )}
        {clip && (
          <span className="ml-auto">{clip.paths.length} in clipboard</span>
        )}
      </div>
    </div>
  );
}
