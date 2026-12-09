import { useEffect, useRef, useState } from "react";
import { Minus, Plus, SquareTerminal, X } from "lucide-react";
import {
  ask,
  registerCloseGuard,
  setSettings,
  setWindowTitle,
  useOS,
  useSettings,
  type AppProps,
} from "../os/store";
import {
  basename,
  dirname,
  getNode,
  HOME,
  isDir,
  normalize,
  readFile,
  writeFile,
} from "../os/fs";
import { loadJSON, saveJSON } from "../os/persist";
import {
  Ansi,
  c,
  COMMANDS,
  executeShell,
  registerOutput,
  type Ctx,
} from "../os/shell";
import { useAppCommands } from "../os/appCommands";
const THEMES: Record<
  string,
  { name: string; bg: string; fg: string; bar: string }
> = {
  mac: { name: "macOS Basic", bg: "#202127", fg: "#d8d8dd", bar: "#292a31" },
  dracula: { name: "Dracula", bg: "#282a36", fg: "#f8f8f2", bar: "#343646" },
  solarized: {
    name: "Solarized Dark",
    bg: "#002b36",
    fg: "#93a1a1",
    bar: "#073642",
  },
  matrix: {
    name: "Matrix Green",
    bg: "#071109",
    fg: "#70e890",
    bar: "#102515",
  },
};
const editorGuards = new Map<string, () => Promise<boolean>>();
export default function Terminal({ winId, props }: AppProps) {
  useEffect(
    () =>
      registerCloseGuard(winId, async () => {
        for (const [key, guard] of editorGuards)
          if (key.startsWith(winId + ":") && !(await guard())) return false;
        return true;
      }),
    [winId],
  );
  const [tabs, setTabs] = useState(["1"]);
  const [active, setActive] = useState("1");
  const s = useSettings();
  const theme = THEMES[s.terminalTheme] || THEMES.mac;
  useAppCommands(winId, "terminal", (cmd) => {
    if (cmd === "new-tab") {
      const id = String(Date.now());
      setTabs((t) => [...t, id]);
      setActive(id);
    }
  });
  return (
    <div
      className="terminal-shell flex h-full flex-col"
      style={{
        background: theme.bg,
        color: theme.fg,
        fontSize: s.terminalSize,
      }}
    >
      <div
        className="flex h-9 shrink-0 items-center gap-1 border-b border-white/5 px-2"
        style={{ background: theme.bar }}
      >
        {tabs.map((id, i) => (
          <div
            key={id}
            className={`flex h-full items-center gap-4 rounded-t-md px-3 text-[10px] ${id === active ? "bg-white/5" : "opacity-45"}`}
          >
            <button
              className="flex items-center gap-2"
              onClick={() => setActive(id)}
            >
              <SquareTerminal size={11} />
              zsh {i + 1}
            </button>
            {tabs.length > 1 && (
              <button
                aria-label="Close terminal tab"
                onClick={async () => {
                  if (
                    !(await ask.confirm(
                      "Close this terminal tab?",
                      "Running commands and unsaved inline editor content will be closed.",
                      "Close tab",
                    ))
                  )
                    return;
                  const left = tabs.filter((t) => t !== id);
                  setTabs(left);
                  if (active === id) setActive(left[0]);
                }}
              >
                <X size={10} />
              </button>
            )}
          </div>
        ))}
        <button
          className="grid size-7 place-items-center text-white/50 hover:text-white"
          title="New terminal tab"
          onClick={() => {
            const id = String(Date.now());
            setTabs((t) => [...t, id]);
            setActive(id);
          }}
        >
          <Plus size={13} />
        </button>
        <div className="flex-1" />
        <select
          aria-label="Terminal color theme"
          value={s.terminalTheme}
          onChange={(e) => setSettings({ terminalTheme: e.target.value })}
          className="max-w-28 rounded border border-white/10 bg-transparent px-1 py-0.5 text-[9px] !text-inherit outline-none"
        >
          {Object.entries(THEMES).map(([id, t]) => (
            <option key={id} value={id} className="bg-[#282a36] text-white">
              {t.name}
            </option>
          ))}
        </select>
        <button
          title="Smaller terminal text"
          className="ml-1 p-1"
          onClick={() =>
            setSettings({ terminalSize: Math.max(10, s.terminalSize - 1) })
          }
        >
          <Minus size={12} />
        </button>
        <button
          title="Larger terminal text"
          className="p-1"
          onClick={() =>
            setSettings({ terminalSize: Math.min(24, s.terminalSize + 1) })
          }
        >
          <Plus size={12} />
        </button>
      </div>
      <div className="relative min-h-0 flex-1">
        {tabs.map((id) => (
          <div
            key={id}
            className="absolute inset-0"
            style={{ display: id === active ? "block" : "none" }}
          >
            <TerminalSession
              winId={winId}
              sessionId={id}
              active={id === active}
              initialCwd={props.cwd}
              command={id === "1" ? props.command : undefined}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
function TerminalSession({
  winId,
  sessionId,
  active,
  initialCwd,
  command,
}: {
  winId: string;
  sessionId: string;
  active: boolean;
  initialCwd?: string;
  command?: string;
}) {
  const outputId = `${winId}:${sessionId}`;
  const [lines, setLines] = useState<string[]>([
    c("1;35", "  WEB DOCK"),
    "  Your desktop. Your command line.",
    c("90", "  zsh-web 2.0  |  type help to explore"),
    "",
  ]);
  const [input, setInput] = useState("");
  const [cwd, setCwd] = useState(
    initialCwd && isDir(initialCwd) ? initialCwd : HOME,
  );
  const cwdRef = useRef(cwd);
  const [busy, setBusy] = useState(false);
  const controller = useRef(new AbortController());
  const [editor, setEditor] = useState<{
    path: string;
    content: string;
    saved: string;
  } | null>(null);
  const editorRef = useRef(editor);
  editorRef.current = editor;
  const [editorStatus, setEditorStatus] = useState("");
  const textRef = useRef<HTMLTextAreaElement>(null);
  const history = useRef(loadJSON<string[]>("shell.history", []));
  const aliases = useRef(
    loadJSON<Record<string, string>>("shell.aliases", {
      ll: "ls -la",
      la: "ls -a",
    }),
  );
  const env = useRef(
    loadJSON<Record<string, string>>("shell.env", {
      HOME,
      USER: "webdock",
      HOSTNAME: "localhost",
      SHELL: "/bin/zsh-web",
      PATH: "/usr/bin:/bin",
      TERM: "xterm-256color",
      EDITOR: "nano",
    }),
  );
  const index = useRef(-1);
  const draft = useRef("");
  const inputRef = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);
  const windowActive = useOS((s) => s.activeId === winId);
  const print = (text: string) =>
    setLines((l) => [...l, ...text.split("\n")].slice(-1600));
  const prompt = () =>
    c("35", "webdock") +
    c("90", "@localhost ") +
    c(
      "36",
      cwdRef.current === HOME
        ? "~"
        : cwdRef.current.startsWith(`${HOME}/`)
          ? `~${cwdRef.current.slice(HOME.length)}`
          : cwdRef.current,
    ) +
    c("90", " % ");
  const context = (): Ctx => ({
    winId,
    outputId,
    get cwd() {
      return cwdRef.current;
    },
    setCwd(p) {
      cwdRef.current = p;
      setCwd(p);
    },
    clear: () => setLines([]),
    env: env.current,
    aliases: aliases.current,
    history: history.current,
    signal: controller.current.signal,
    editor(p) {
      const text = getNode(p)?.type === "file" ? readFile(p) : "";
      setEditor({ path: p, content: text, saved: text });
      setTimeout(() => textRef.current?.focus(), 30);
    },
    run: (line) => executeShell(line, context()),
  });
  const run = async (line: string, echo = true) => {
    if (!line.trim()) {
      print(prompt());
      return;
    }
    if (echo) print(prompt() + line);
    history.current = [...loadJSON<string[]>("shell.history", []), line].slice(
      -400,
    );
    saveJSON("shell.history", history.current);
    controller.current = new AbortController();
    setBusy(true);
    try {
      await executeShell(line, context());
    } catch (e) {
      print(
        c(
          "31",
          controller.current.signal.aborted ? "^C" : (e as Error).message,
        ),
      );
    } finally {
      setBusy(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  };
  useEffect(() => {
    const unregister = registerOutput(outputId, print);
    const t = setTimeout(async () => {
      if (initialized.current) return;
      initialized.current = true;
      const savedEnv = loadJSON<Record<string, string> | null>(
        "shell.env",
        null,
      );
      const savedAliases = loadJSON<Record<string, string> | null>(
        "shell.aliases",
        null,
      );
      try {
        for (const line of readFile(`${HOME}/.zshrc`).split("\n"))
          if (line.trim() && !line.trim().startsWith("#"))
            await executeShell(line, context());
      } catch {
        /* A missing rc file is valid. */
      }
      if (savedEnv) Object.assign(env.current, savedEnv);
      if (savedAliases) Object.assign(aliases.current, savedAliases);
      saveJSON("shell.env", env.current);
      saveJSON("shell.aliases", aliases.current);
      if (command) void run(command);
    }, 20);
    return () => {
      clearTimeout(t);
      unregister();
    };
  }, []);
  useEffect(() => () => controller.current.abort(), []);
  useAppCommands(winId, "terminal", (cmd, payload) => {
    if (!active) return;
    if (cmd === "run" && typeof payload === "string") {
      void run(payload);
    }
  });
  useEffect(() => {
    if (active && windowActive && !editor) inputRef.current?.focus();
    if (active) setWindowTitle(winId, `${basename(cwd)} - zsh - Terminal`);
  }, [active, windowActive, editor, cwd, winId]);
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines, busy]);
  const discard = async () =>
    !editorRef.current ||
    editorRef.current.content === editorRef.current.saved ||
    (await ask.confirm(
      "Unsaved terminal buffer",
      "Discard changes in the inline editor? Use Ctrl+O to save first.",
      "Discard",
      true,
    ));
  useEffect(() => {
    editorGuards.set(outputId, discard);
    return () => {
      editorGuards.delete(outputId);
    };
  }, []);
  const exitEditor = async () => {
    if (await discard()) {
      setEditor(null);
      setEditorStatus("");
    }
  };
  const saveEditor = async () => {
    const e = editorRef.current;
    if (!e) return;
    try {
      if (!isDir(dirname(e.path)))
        throw new Error("The parent directory does not exist.");
      writeFile(e.path, e.content);
      setEditor((v) => (v ? { ...v, saved: v.content } : null));
      setEditorStatus(
        `Wrote ${e.content.split("\n").length} lines to ${e.path}`,
      );
    } catch (error) {
      setEditorStatus((error as Error).message);
    }
  };
  const complete = () => {
    const m = /^(.*?)(\S*)$/.exec(input)!;
    const before = m[1],
      word = m[2];
    let candidates: string[];
    if (!before.trim() && !word.includes("/"))
      candidates = [
        ...Object.keys(COMMANDS),
        ...Object.keys(aliases.current),
      ].filter((k) => k.startsWith(word));
    else {
      const slash = word.lastIndexOf("/"),
        prefix = slash >= 0 ? word.slice(0, slash + 1) : "",
        name = slash >= 0 ? word.slice(slash + 1) : word;
      const node = getNode(normalize(prefix || ".", cwdRef.current));
      candidates =
        node?.type === "dir"
          ? Object.entries(node.children)
              .filter(([k]) => k.startsWith(name))
              .map(([k, v]) => prefix + k + (v.type === "dir" ? "/" : ""))
          : [];
    }
    candidates = [...new Set(candidates)];
    if (!candidates.length) return;
    if (candidates.length === 1) {
      const result = candidates[0].replace(/ /g, "\\ ");
      setInput(before + result + (result.endsWith("/") ? "" : " "));
      return;
    }
    let common = candidates[0];
    for (const cand of candidates)
      while (!cand.startsWith(common)) common = common.slice(0, -1);
    if (common.length > word.length) setInput(before + common);
    else print(prompt() + input + "\n" + candidates.join("  "));
  };
  const key = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey && e.key.toLowerCase() === "c" && busy) {
      e.preventDefault();
      controller.current.abort();
      return;
    }
    if (busy) return;
    if (e.key === "Enter") {
      const line = input;
      setInput("");
      index.current = -1;
      void run(line);
    } else if (e.key === "Tab") {
      e.preventDefault();
      complete();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const h = history.current;
      if (!h.length) return;
      if (index.current < 0) {
        draft.current = input;
        index.current = h.length - 1;
      } else index.current = Math.max(0, index.current - 1);
      setInput(h[index.current]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (index.current < 0) return;
      if (index.current >= history.current.length - 1) {
        index.current = -1;
        setInput(draft.current);
      } else setInput(history.current[++index.current]);
    } else if (e.ctrlKey && e.key.toLowerCase() === "l") {
      e.preventDefault();
      setLines([]);
    } else if (e.ctrlKey && e.key.toLowerCase() === "c") {
      e.preventDefault();
      if (!getSelection()?.toString()) {
        print(prompt() + input + "^C");
        setInput("");
      }
    } else if (e.ctrlKey && e.key.toLowerCase() === "u") {
      e.preventDefault();
      setInput("");
    }
  };
  if (editor)
    return (
      <div
        className="flex h-full flex-col"
        onKeyDown={(e) => {
          if (e.ctrlKey && e.key.toLowerCase() === "o") {
            e.preventDefault();
            void saveEditor();
          } else if (e.ctrlKey && e.key.toLowerCase() === "x") {
            e.preventDefault();
            void exitEditor();
          }
        }}
      >
        <div className="flex shrink-0 justify-between bg-[#c2c2d1] px-4 py-1 text-[11px] text-[#25252c]">
          <span>GNU nano (Web Dock)</span>
          <span>
            {editor.path}
            {editor.content !== editor.saved ? " *" : ""}
          </span>
        </div>
        <textarea
          ref={textRef}
          autoFocus
          aria-label="Nano editor"
          value={editor.content}
          onChange={(e) => setEditor({ ...editor, content: e.target.value })}
          spellCheck={false}
          className="min-h-0 flex-1 resize-none bg-transparent p-4 font-mono !text-inherit outline-none"
          style={{ fontSize: "inherit" }}
        />
        {editorStatus && (
          <div className="py-1 text-center text-[10px] text-green-300">
            [ {editorStatus} ]
          </div>
        )}
        <div className="flex shrink-0 gap-6 bg-white/10 px-4 py-2 text-[11px]">
          <button onClick={() => void saveEditor()}>^O Write Out</button>
          <button onClick={() => void exitEditor()}>^X Exit</button>
          <span className="ml-auto opacity-50">
            {editor.content.length} characters
          </span>
        </div>
      </div>
    );
  return (
    <div
      ref={scroller}
      className="selectable h-full cursor-text overflow-auto p-5 leading-[1.65]"
      onClick={() => {
        if (!getSelection()?.toString()) inputRef.current?.focus();
      }}
    >
      {lines.map((l, i) => (
        <div key={i} className="min-h-[1.65em] whitespace-pre-wrap break-words">
          <Ansi text={l} />
        </div>
      ))}
      <div className="flex">
        <span className="shrink-0 whitespace-pre">
          <Ansi
            text={busy ? c("90", "Running... Ctrl+C to interrupt ") : prompt()}
          />
        </span>
        <input
          ref={inputRef}
          aria-label="Terminal command"
          autoFocus
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          value={input}
          onChange={(e) => !busy && setInput(e.target.value)}
          onKeyDown={key}
          className="min-w-0 flex-1 bg-transparent !text-inherit caret-current outline-none"
          style={{ font: "inherit" }}
        />
      </div>
    </div>
  );
}
