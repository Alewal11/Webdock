import { useEffect, useRef, useState } from "react";
import {
  Code2,
  Columns2,
  Download,
  Eye,
  FolderOpen,
  Plus,
  Save,
  WrapText,
  X,
} from "lucide-react";
import {
  ask,
  registerCloseGuard,
  setWindowTitle,
  type AppProps,
} from "../os/store";
import { basename, dirname, HOME, isFile, readFile, writeFile } from "../os/fs";
import { downloadText, loadJSON, saveJSON } from "../os/persist";
import Markdown from "../components/Markdown";
import { useAppCommands } from "../os/appCommands";
interface Doc {
  id: string;
  path: string | null;
  text: string;
  saved: string;
}
const fresh = (path?: string): Doc => {
  const text = path && isFile(path) ? readFile(path) : "";
  return {
    id: `doc-${Date.now()}-${Math.random()}`,
    path: path || null,
    text,
    saved: text,
  };
};
export default function Notepad({ winId, props }: AppProps) {
  const [docs, setDocs] = useState<Doc[]>(() =>
    props.path
      ? [fresh(props.path)]
      : loadJSON<Doc[]>("editor.drafts", []).length
        ? loadJSON<Doc[]>("editor.drafts", [])
        : [fresh()],
  );
  const [index, setIndex] = useState(0);
  const [preview, setPreview] = useState(false);
  const [mono, setMono] = useState(true);
  const [wrap, setWrap] = useState(true);
  const [size, setSize] = useState(13);
  const [cursor, setCursor] = useState({ line: 1, col: 1 });
  const ta = useRef<HTMLTextAreaElement>(null);
  const doc = docs[Math.min(index, docs.length - 1)];
  const live = useRef(docs);
  live.current = docs;
  const activeRef = useRef(index);
  activeRef.current = index;
  useEffect(() => {
    saveJSON("editor.drafts", docs);
  }, [docs]);
  useEffect(
    () =>
      setWindowTitle(
        winId,
        `${doc.text !== doc.saved ? "* " : ""}${doc.path ? basename(doc.path) : "Untitled"} - TextEdit`,
      ),
    [doc, winId],
  );
  const patch = (id: string, next: Partial<Doc>) =>
    setDocs((all) => all.map((d) => (d.id === id ? { ...d, ...next } : d)));
  const save = async (
    d: Doc = live.current[activeRef.current],
    as = false,
  ): Promise<boolean> => {
    let path = d.path;
    if (!path || as)
      path = await ask.pickFile(
        "save",
        path ? dirname(path) : `${HOME}/Documents`,
        path ? basename(path) : "Untitled.txt",
      );
    if (!path) return false;
    try {
      writeFile(path, d.text);
      patch(d.id, { path, saved: d.text });
      return true;
    } catch (e) {
      void ask.alert("Could not save", (e as Error).message);
      return false;
    }
  };
  const confirm = async (d: Doc) => {
    if (d.text === d.saved) return true;
    const result = await ask.choice(
      "Keep your changes?",
      `Save changes to ${d.path ? basename(d.path) : "Untitled"}? Your draft is kept locally until discarded.`,
      [
        { label: "Cancel", value: "cancel" },
        { label: "Discard", value: "discard", variant: "danger" },
        { label: "Save", value: "save", variant: "primary" },
      ],
    );
    return result === "save" ? save(d) : result === "discard";
  };
  useEffect(
    () =>
      registerCloseGuard(winId, async () => {
        for (const d of live.current) if (!(await confirm(d))) return false;
        saveJSON("editor.drafts", []);
        return true;
      }),
    [winId],
  );
  const newDoc = () => {
    setDocs((all) => [...all, fresh()]);
    setIndex(docs.length);
  };
  useAppCommands(winId, "notepad", (cmd, payload) => {
    if (cmd === "new-doc") newDoc();
    else if (cmd === "open") void open();
    else if (cmd === "save") void save();
    else if (cmd === "save-as") void save(doc, true);
    else if (cmd === "export")
      downloadText(doc.path ? basename(doc.path) : "Untitled.txt", doc.text);
    else if (cmd === "toggle-mono") setMono((m) => !m);
    else if (cmd === "toggle-wrap") setWrap((w) => !w);
    else if (cmd === "toggle-preview") setPreview((p) => !p);
    else if (cmd === "font-delta" && typeof payload === "number")
      setSize((s) => Math.max(11, Math.min(24, s + payload)));
    else if (cmd === "insert" && typeof payload === "string")
      patch(doc.id, { text: doc.text + payload });
  });
  const open = async () => {
    const path = await ask.pickFile("open", `${HOME}/Documents`);
    if (!path) return;
    const existing = docs.findIndex((d) => d.path === path);
    if (existing >= 0) setIndex(existing);
    else {
      setDocs((all) => [...all, fresh(path)]);
      setIndex(docs.length);
    }
  };
  const close = async (i: number) => {
    if (!(await confirm(docs[i]))) return;
    const next = docs.filter((_, j) => i !== j);
    setDocs(next.length ? next : [fresh()]);
    setIndex((n) => Math.max(0, n - (i <= n ? 1 : 0)));
  };
  const locate = () => {
    const el = ta.current;
    if (!el) return;
    const lines = el.value.slice(0, el.selectionStart).split("\n");
    setCursor({ line: lines.length, col: lines[lines.length - 1].length + 1 });
  };
  const key = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      void save(doc, e.shiftKey);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "o") {
      e.preventDefault();
      void open();
    } else if (e.key === "Tab" && e.target === ta.current) {
      e.preventDefault();
      const el = ta.current!,
        start = el.selectionStart;
      patch(doc.id, {
        text: el.value.slice(0, start) + "  " + el.value.slice(el.selectionEnd),
      });
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 2;
      });
    }
  };
  const tool = (
    label: string,
    icon: React.ReactNode,
    fn: () => void,
    on = false,
  ) => (
    <button
      title={label}
      className={`wd-iconbtn ${on ? "bg-accent/10 !text-accent" : ""}`}
      onClick={fn}
    >
      {icon}
    </button>
  );
  return (
    <div className="flex h-full flex-col" onKeyDown={key}>
      <div className="flex h-9 shrink-0 items-center gap-1 overflow-x-auto border-b border-line bg-surface-2 px-2">
        {docs.map((d, i) => (
          <div
            key={d.id}
            className={`flex h-full min-w-24 max-w-48 items-center gap-3 rounded-t px-3 text-[10px] ${i === index ? "bg-surface" : "text-muted"}`}
          >
            <button className="truncate" onClick={() => setIndex(i)}>
              {d.text !== d.saved ? "* " : ""}
              {d.path ? basename(d.path) : "Untitled"}
            </button>
            <button
              aria-label="Close document tab"
              onClick={() => void close(i)}
            >
              <X size={10} />
            </button>
          </div>
        ))}
        {tool("New document tab", <Plus size={14} />, newDoc)}
      </div>
      <div className="flex shrink-0 items-center gap-1 border-b border-line px-3 py-1.5">
        {tool("Open document", <FolderOpen size={15} />, () => void open())}
        {tool("Save (Ctrl+S)", <Save size={15} />, () => void save())}
        {tool("Export text file", <Download size={15} />, () =>
          downloadText(
            doc.path ? basename(doc.path) : "Untitled.txt",
            doc.text,
          ),
        )}
        <div className="mx-2 h-4 w-px bg-line" />
        {tool(
          "Monospace font",
          <Code2 size={15} />,
          () => setMono(!mono),
          mono,
        )}
        {tool("Word wrap", <WrapText size={15} />, () => setWrap(!wrap), wrap)}
        {tool(
          "Live Markdown preview",
          preview ? <Columns2 size={15} /> : <Eye size={15} />,
          () => setPreview(!preview),
          preview,
        )}
        <div className="flex-1" />
        <select
          aria-label="Editor font size"
          className="rounded border border-line bg-surface px-1 py-1 text-[10px]"
          value={size}
          onChange={(e) => setSize(+e.target.value)}
        >
          {[11, 12, 13, 14, 16, 18, 22].map((n) => (
            <option key={n} value={n}>
              {n} px
            </option>
          ))}
        </select>
      </div>
      <div className="flex min-h-0 flex-1">
        <textarea
          ref={ta}
          aria-label="Text editor"
          value={doc.text}
          autoFocus
          spellCheck={!mono}
          wrap={wrap ? "soft" : "off"}
          onChange={(e) => patch(doc.id, { text: e.target.value })}
          onSelect={locate}
          onKeyUp={locate}
          placeholder="A blank page. A world of possibilities."
          className={`min-h-0 min-w-0 flex-1 resize-none bg-surface p-6 leading-[1.8] outline-none placeholder:text-muted/60 ${mono ? "font-mono" : "font-sans"}`}
          style={{ fontSize: size }}
        />
        {preview && (
          <div className="min-w-0 flex-1 overflow-auto border-l border-line bg-surface p-6">
            <div className="mb-4 text-[8px] tracking-[2px] text-muted">
              MARKDOWN PREVIEW
            </div>
            <Markdown text={doc.text} />
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-4 border-t border-line bg-surface-2 px-4 py-1.5 text-[9px] text-muted">
        <span>
          Ln {cursor.line}, Col {cursor.col}
        </span>
        <span>
          {doc.text.trim() ? doc.text.trim().split(/\s+/).length : 0} words
        </span>
        <span>{doc.text.length} characters</span>
        <span className="ml-auto truncate">{doc.path || "Local draft"}</span>
      </div>
    </div>
  );
}
