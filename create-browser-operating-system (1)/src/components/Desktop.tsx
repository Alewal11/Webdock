import { useEffect, useState } from "react";
import {
  FilePlus,
  FolderPlus,
  Image,
  LayoutGrid,
  Pencil,
  RefreshCw,
  SquareTerminal,
  Trash2,
  PanelsTopLeft as WidgetsIcon,
} from "lucide-react";
import Wallpaper, { nextWallpaper } from "./Wallpaper";
import Window from "./Window";
import Widgets from "./Widgets";
import {
  Dock,
  Launchpad,
  MenuBar,
  NotificationPanel,
  Overview,
  QuickPanel,
  Spotlight,
  WidgetPicker,
} from "./ShellNavigation";
import {
  ask,
  openApp,
  os,
  setPanel,
  showMenu,
  useOS,
  useSettings,
} from "../os/store";
import {
  dirname,
  HOME,
  join,
  listDir,
  mkdir,
  move,
  transferInto,
  uniqueName,
  useFS,
  writeFile,
} from "../os/fs";
import { EntryIcon, DockMark } from "../os/icons";
import { openPath } from "../os/open";
import { useDoubleTap } from "../os/useTap";
const DESKTOP = `${HOME}/Desktop`;
let initialized = false;
export default function Desktop() {
  useFS();
  const windows = useOS((s) => s.windows);
  const panel = useOS((s) => s.panel);
  const snap = useOS((s) => s.snap);
  useSettings();
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    if (initialized) return;
    initialized = true;
    const width = Math.min(900, innerWidth - 28);
    openApp("welcome", {
      initialRect: {
        x:
          innerWidth < 850
            ? 10
            : Math.max(35, (innerWidth - width - 230) / 2 + 10),
        y: Math.max(35, (innerHeight - 118 - 650) / 2),
        w: width,
        h: Math.min(650, innerHeight - 130),
      },
    });
  }, []);
  const entries = listDir(DESKTOP);
  const tap = useDoubleTap(openPath, (p) => setSelected(p));
  const newItem = async (folder: boolean) => {
    const name = await ask.prompt(
      folder ? "New folder" : "New document",
      uniqueName(DESKTOP, folder ? "Untitled Folder" : "Untitled.txt"),
    );
    if (!name?.trim()) return;
    try {
      const path = join(DESKTOP, name);
      if (folder) mkdir(path);
      else writeFile(path, "");
    } catch (err) {
      void ask.alert("Cannot create item", (err as Error).message);
    }
  };
  const menu = (e: React.MouseEvent) => {
    e.preventDefault();
    setSelected(null);
    showMenu(e.clientX, e.clientY, [
      {
        label: "New Folder",
        icon: <FolderPlus size={14} />,
        onClick: () => void newItem(true),
      },
      {
        label: "New Text Document",
        icon: <FilePlus size={14} />,
        onClick: () => void newItem(false),
      },
      { separator: true },
      {
        label: "Change Wallpaper",
        icon: <Image size={14} />,
        onClick: () => openApp("settings", { tab: "personalization" }),
      },
      {
        label: "Next Wallpaper",
        icon: <RefreshCw size={14} />,
        onClick: nextWallpaper,
      },
      {
        label: "Add Widgets",
        icon: <WidgetsIcon size={14} />,
        onClick: () => setPanel("widgets"),
      },
      { separator: true },
      {
        label: "Open Terminal Here",
        icon: <SquareTerminal size={14} />,
        onClick: () => openApp("terminal", { cwd: DESKTOP }),
      },
      {
        label: "Open Launchpad",
        icon: <LayoutGrid size={14} />,
        onClick: () => setPanel("start"),
      },
    ]);
  };
  return (
    <div
      className="fixed inset-0 overflow-hidden"
      onContextMenu={menu}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          setSelected(null);
          os.set({ activeId: null });
        }
      }}
    >
      <div
        className="absolute inset-0"
        onContextMenu={menu}
        onPointerDown={() => setSelected(null)}
      >
        <Wallpaper />
      </div>
      <Widgets />
      <div
        className="desktop-files absolute right-7 flex flex-wrap justify-end gap-4"
        style={{ top: 500, width: 230 }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("text/webdock-path"))
            e.preventDefault();
        }}
        onDrop={(e) => {
          const raw = e.dataTransfer.getData("text/webdock-path");
          if (raw) {
            e.preventDefault();
            try {
              raw.split("\n").forEach((p) => {
                if (dirname(p) !== DESKTOP) transferInto(p, DESKTOP, "move");
              });
            } catch (err) {
              void ask.alert("Cannot move", (err as Error).message);
            }
          }
        }}
      >
        {entries.map((en) => (
          <button
            key={en.path}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData("text/webdock-path", en.path);
              e.dataTransfer.effectAllowed = "move";
            }}
            onClick={(e) => tap(en.path, e)}
            onKeyDown={(e) => e.key === "Enter" && openPath(en.path)}
            className={`desktop-file ${selected === en.path ? "selected" : ""}`}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setSelected(en.path);
              showMenu(e.clientX, e.clientY, [
                { label: "Open", onClick: () => openPath(en.path) },
                {
                  label: "Rename",
                  icon: <Pencil size={13} />,
                  onClick: async () => {
                    const n = await ask.prompt("Rename", en.name);
                    if (n?.trim() && n !== en.name) {
                      try {
                        move(en.path, join(DESKTOP, n));
                      } catch (err) {
                        void ask.alert("Cannot rename", (err as Error).message);
                      }
                    }
                  },
                },
                {
                  label: "Move to Trash",
                  danger: true,
                  icon: <Trash2 size={13} />,
                  onClick: () =>
                    transferInto(en.path, `${HOME}/.Trash`, "move"),
                },
              ]);
            }}
          >
            <EntryIcon
              name={en.name}
              dir={en.node.type === "dir"}
              content={en.node.type === "file" ? en.node.content : undefined}
              size={44}
            />
            <span>{en.name}</span>
          </button>
        ))}
      </div>
      <div
        className="desktop-area isolate"
        onContextMenu={(e) => e.stopPropagation()}
      >
        {snap && (
          <div
            className="pointer-events-none absolute z-[1] rounded-xl border-2 border-white/50 bg-white/15 backdrop-blur-sm"
            style={{
              left: snap.x + 5,
              top: snap.y + 5,
              width: snap.w - 10,
              height: snap.h - 10,
            }}
          />
        )}{" "}
        {windows.map((w) => (
          <Window key={w.id} win={w} />
        ))}
      </div>
      <MenuBar />
      <div className="desktop-watermark">
        <DockMark size={15} />
        <span>
          Web Dock <span className="ml-1 opacity-60">2.0</span>
        </span>
      </div>
      {panel && (
        <div
          className="fixed inset-0 z-[9100]"
          onPointerDown={() => setPanel(null)}
        />
      )}
      {panel === "start" && <Launchpad />}
      {panel === "spotlight" && <Spotlight />}
      {panel === "quick" && <QuickPanel />}
      {panel === "calendar" && <NotificationPanel />}
      {panel === "overview" && <Overview />}
      {panel === "widgets" && <WidgetPicker />}
      <Dock />
      <button
        className="fixed bottom-0 right-0 z-[9500] h-8 w-3 border-l border-white/10 hover:bg-white/20"
        title="Show Desktop"
        aria-label="Show Desktop"
        onClick={() => {
          const visible = windows.some((w) => !w.minimized);
          os.set({
            windows: windows.map((w) => ({ ...w, minimized: visible })),
            activeId: null,
          });
        }}
      />
    </div>
  );
}
