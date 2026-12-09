import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  FileText,
  Home,
  Image as ImageIcon,
  Download,
  Monitor,
} from "lucide-react";
import { resolveDialog, useOS, type DialogReq } from "../os/store";
import {
  basename,
  dirname,
  extname,
  HOME,
  isDir,
  join,
  listDir,
  exists,
  useFS,
} from "../os/fs";
import { FileIcon } from "../os/icons";
import { useDoubleTap } from "../os/useTap";
import { cn } from "../utils/cn";

export default function Dialogs() {
  const d = useOS((s) => s.dialogs[0]);
  useEffect(() => {
    if (!d) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") resolveDialog(d.id, null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [d]);
  if (!d) return null;
  return (
    <div className="animate-fade fixed inset-0 z-[11000] grid place-items-center bg-black/45 p-3 backdrop-blur-[2px]">
      {d.kind === "prompt" && <Prompt key={d.id} d={d} />}
      {d.kind === "choice" && <Choice key={d.id} d={d} />}
      {d.kind === "file" && <FilePicker key={d.id} d={d} />}
    </div>
  );
}

const btn = "rounded-lg px-4 py-1.5 text-[13px] font-medium transition-colors";

function Prompt({ d }: { d: Extract<DialogReq, { kind: "prompt" }> }) {
  const [v, setV] = useState(d.value);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const dot = d.value.lastIndexOf(".");
    el.setSelectionRange(0, dot > 0 ? dot : d.value.length);
  }, [d.value]);
  const submit = () => resolveDialog(d.id, v);
  return (
    <div className="animate-pop glass-strong w-full max-w-sm rounded-2xl border border-line p-5 shadow-2xl shadow-black/50">
      <div className="text-[15px] font-semibold text-fg">{d.title}</div>
      {d.message && (
        <div className="mt-1 text-[13px] text-muted">{d.message}</div>
      )}
      <input
        ref={ref}
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        className="mt-4 w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-[13px] text-fg outline-none focus:border-accent"
      />
      <div className="mt-5 flex justify-end gap-2">
        <button
          className={cn(btn, "bg-surface-3 text-fg hover:brightness-110")}
          onClick={() => resolveDialog(d.id, null)}
        >
          Cancel
        </button>
        <button
          className={cn(btn, "bg-accent text-accent-fg hover:brightness-110")}
          onClick={submit}
        >
          {d.okLabel ?? "OK"}
        </button>
      </div>
    </div>
  );
}

function Choice({ d }: { d: Extract<DialogReq, { kind: "choice" }> }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;
      const b = d.buttons.find(
        (x) => x.variant === "primary" || x.variant === "danger",
      );
      if (b) resolveDialog(d.id, b.value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [d]);
  return (
    <div className="animate-pop glass-strong w-full max-w-sm rounded-2xl border border-line p-5 shadow-2xl shadow-black/50">
      <div className="text-[15px] font-semibold text-fg">{d.title}</div>
      <div className="mt-1.5 whitespace-pre-wrap text-[13px] text-muted">
        {d.message}
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        {d.buttons.map((b) => (
          <button
            key={b.value}
            className={cn(
              btn,
              b.variant === "primary" &&
                "bg-accent text-accent-fg hover:brightness-110",
              b.variant === "danger" &&
                "bg-red-500 text-white hover:brightness-110",
              (!b.variant || b.variant === "default") &&
                "bg-surface-3 text-fg hover:brightness-110",
            )}
            onClick={() => resolveDialog(d.id, b.value)}
          >
            {b.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const PLACES = [
  { name: "Home", path: HOME, icon: Home },
  { name: "Desktop", path: HOME + "/Desktop", icon: Monitor },
  { name: "Documents", path: HOME + "/Documents", icon: FileText },
  { name: "Pictures", path: HOME + "/Pictures", icon: ImageIcon },
  { name: "Downloads", path: HOME + "/Downloads", icon: Download },
];

function FilePicker({ d }: { d: Extract<DialogReq, { kind: "file" }> }) {
  useFS();
  const [cwd, setCwd] = useState(isDir(d.startDir) ? d.startDir : HOME);
  const [name, setName] = useState(d.name ?? "");
  const [warn, setWarn] = useState(false);
  const [sel, setSel] = useState<string | null>(null);

  const entries = listDir(cwd).filter(
    (e) =>
      e.node.type === "dir" ||
      !d.extensions ||
      d.extensions.includes(extname(e.name)),
  );

  const finish = (path: string) => resolveDialog(d.id, path);

  const confirm = () => {
    if (d.mode === "open") {
      if (sel && !isDir(sel)) finish(sel);
      else if (sel) setCwd(sel);
      return;
    }
    let n = name.trim();
    if (!n) return;
    if (!extname(n) && d.extensions?.[0]) n += "." + d.extensions[0];
    const path = join(cwd, n);
    if (isDir(path)) {
      setCwd(path);
      setName("");
      return;
    }
    if (exists(path) && !warn) {
      setWarn(true);
      return;
    }
    finish(path);
  };

  const tap = useDoubleTap(
    (path) => {
      if (isDir(path)) {
        setCwd(path);
        setSel(null);
      } else if (d.mode === "open") finish(path);
      else {
        setName(basename(path));
        setWarn(true);
      }
    },
    (path) => {
      setSel(path);
      setWarn(false);
      if (!isDir(path) && d.mode === "save") setName(basename(path));
    },
  );

  const crumbs = cwd.split("/").filter(Boolean);

  return (
    <div className="animate-pop flex h-[min(480px,92vh)] w-full max-w-[640px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl shadow-black/50">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div className="text-[15px] font-semibold">
          {d.mode === "open" ? "Open file" : "Save as"}
        </div>
      </div>
      <div className="flex items-center gap-2 border-b border-line bg-surface-2 px-3 py-2">
        <button
          className="grid size-7 place-items-center rounded-md text-muted hover:bg-surface-3 hover:text-fg"
          onClick={() => {
            setCwd(dirname(cwd));
            setSel(null);
          }}
          disabled={cwd === "/"}
        >
          <ArrowUp size={15} />
        </button>
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden text-[13px] text-muted">
          <button className="hover:text-fg" onClick={() => setCwd("/")}>
            /
          </button>
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1">
              <button
                className="truncate hover:text-fg"
                onClick={() => setCwd("/" + crumbs.slice(0, i + 1).join("/"))}
              >
                {c}
              </button>
              {i < crumbs.length - 1 && <span>/</span>}
            </span>
          ))}
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="hidden w-40 shrink-0 flex-col gap-0.5 border-r border-line bg-surface-2/60 p-2 sm:flex">
          {PLACES.map((p) => (
            <button
              key={p.path}
              onClick={() => {
                setCwd(p.path);
                setSel(null);
              }}
              className={cn(
                "flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-surface-3",
                cwd === p.path && "bg-accent/20",
              )}
            >
              <p.icon size={15} className="text-accent" />
              {p.name}
            </button>
          ))}
        </div>
        <div className="min-w-0 flex-1 overflow-auto p-2">
          {entries.length === 0 && (
            <div className="py-10 text-center text-[13px] text-muted">
              This folder is empty
            </div>
          )}
          {entries.map((e) => {
            const eExt = extname(e.name);
            const fLabel =
              e.node.type === "dir"
                ? "Folder"
                : eExt
                  ? `${eExt.toUpperCase()} file`
                  : "File";
            return (
              <button
                key={e.path}
                onClick={(ev) => tap(e.path, ev)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px]",
                  sel === e.path ? "bg-accent/25" : "hover:bg-surface-2",
                )}
              >
                <FileIcon name={e.name} dir={e.node.type === "dir"} size={20} />
                <span className="truncate">{e.name}</span>
                <span className="ml-auto shrink-0 text-[10px] text-muted">
                  {fLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="border-t border-line bg-surface-2 p-3">
        {d.mode === "save" && (
          <div className="mb-3 flex items-center gap-2">
            <span className="text-[13px] text-muted">Name</span>
            <input
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setWarn(false);
              }}
              onKeyDown={(e) => e.key === "Enter" && confirm()}
              className="flex-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-[13px] outline-none focus:border-accent"
            />
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 truncate text-xs text-amber-400">
            {warn &&
              "A file with this name exists. Click Save again to replace it."}
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              className={cn(btn, "bg-surface-3 hover:brightness-110")}
              onClick={() => resolveDialog(d.id, null)}
            >
              Cancel
            </button>
            <button
              className={cn(
                btn,
                "bg-accent text-accent-fg hover:brightness-110 disabled:opacity-40",
              )}
              disabled={d.mode === "open" ? !sel : !name.trim()}
              onClick={confirm}
            >
              {d.mode === "open"
                ? sel && isDir(sel)
                  ? "Open folder"
                  : "Open"
                : warn
                  ? "Replace"
                  : "Save"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
