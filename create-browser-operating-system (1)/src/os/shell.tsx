import { APP_LIST } from "./appMeta";
import { forceClose, openApp, os, powerAction, setSettings } from "./store";
import {
  chmod,
  permissions,
  basename,
  copy,
  exists,
  formatSize,
  getNode,
  isDir,
  listDir,
  mkdir,
  move,
  normalize,
  readFile,
  remove,
  sizeOf,
  STORAGE_LIMIT,
  totalSize,
  writeFile,
  type FSNode,
} from "./fs";
import { WALLPAPERS } from "./wallpapers";
import { openPath } from "./open";

/* ---------------- ANSI rendering ---------------- */
const ESC = "\x1b";
const PALETTE: Record<number, string> = {
  30: "#6b7280",
  31: "#f87171",
  32: "#4ade80",
  33: "#facc15",
  34: "#60a5fa",
  35: "#c084fc",
  36: "#22d3ee",
  37: "#e5e7eb",
  90: "#9ca3af",
  91: "#fca5a5",
  92: "#86efac",
  93: "#fde047",
  94: "#93c5fd",
  95: "#d8b4fe",
  96: "#67e8f9",
  97: "#ffffff",
};
export const c = (code: string, s: string) => `${ESC}[${code}m${s}${ESC}[0m`;
export const stripAnsi = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, "");

export function Ansi({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  const re = /\x1b\[([0-9;]*)m/g;
  let color: string | undefined;
  let bold = false;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  const push = (s: string) => {
    if (s)
      parts.push(
        <span key={k++} style={{ color, fontWeight: bold ? 700 : undefined }}>
          {s}
        </span>,
      );
  };
  while ((m = re.exec(text))) {
    push(text.slice(last, m.index));
    last = m.index + m[0].length;
    for (const code of (m[1] || "0").split(";").map(Number)) {
      if (code === 0) {
        color = undefined;
        bold = false;
      } else if (code === 1) bold = true;
      else if (PALETTE[code]) color = PALETTE[code];
    }
  }
  push(text.slice(last));
  return <>{parts}</>;
}

/* ---------------- shell ---------------- */
export interface Ctx {
  outputId?: string;
  signal: AbortSignal;
  aliases: Record<string, string>;
  editor: (path: string) => void;
  run: (line: string) => Promise<boolean>;
  cwd: string;
  setCwd: (p: string) => void;
  clear: () => void;
  env: Record<string, string>;
  history: string[];
  winId: string;
}
type Cmd = {
  desc: string;
  run: (
    args: string[],
    ctx: Ctx,
    stdin: string | null,
  ) => string | void | Promise<string | void>;
};

const abs = (ctx: Ctx, p: string) => normalize(p, ctx.cwd);
const fmtDate = (t: number) =>
  new Date(t).toLocaleString([], {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

function flags(args: string[]) {
  const f = new Set<string>();
  const rest: string[] = [];
  for (const a of args) {
    if (/^-[a-zA-Z]+$/.test(a)) for (const ch of a.slice(1)) f.add(ch);
    else rest.push(a);
  }
  return { f, rest };
}

function treeLines(dirPath: string, prefix = "", depth = 0): string[] {
  if (depth > 6) return [];
  const out: string[] = [];
  const es = listDir(dirPath);
  es.forEach((e, i) => {
    const last = i === es.length - 1;
    out.push(
      prefix +
        (last ? "└── " : "├── ") +
        (e.node.type === "dir" ? c("1;34", e.name) : e.name),
    );
    if (e.node.type === "dir")
      out.push(
        ...treeLines(e.path, prefix + (last ? "    " : "│   "), depth + 1),
      );
  });
  return out;
}

const FORTUNES = [
  "A journey of a thousand tabs begins with a single click.",
  "There is no cloud, it's just someone else's browser.",
  "It works on my machine. And in yours, apparently.",
  "Have you tried turning it off and on again? (try: reboot)",
  "Simplicity is the ultimate sophistication.",
  "The best way to predict the future is to implement it.",
  "First, solve the problem. Then, write the code.",
  "Weeks of coding can save you hours of planning.",
];

function cowsay(msg: string) {
  const lines = msg.match(/.{1,38}(\s|$)/g)?.map((l) => l.trim()) ?? [msg];
  const w = Math.max(...lines.map((l) => l.length));
  const top = " " + "_".repeat(w + 2);
  const bot = " " + "-".repeat(w + 2);
  const body = lines.map((l, i) => {
    const [a, b] =
      lines.length === 1
        ? ["<", ">"]
        : i === 0
          ? ["/", "\\"]
          : i === lines.length - 1
            ? ["\\", "/"]
            : ["|", "|"];
    return `${a} ${l.padEnd(w)} ${b}`;
  });
  return [
    top,
    ...body,
    bot,
    "        \\   ^__^",
    "         \\  (oo)\\_______",
    "            (__)\\       )\\/\\",
    "                ||----w |",
    "                ||     ||",
  ].join("\n");
}

function uptimeStr() {
  const s = Math.floor((Date.now() - os.get().bootedAt) / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? h + "h " : ""}${m}m ${s % 60}s`;
}

export const COMMANDS: Record<string, Cmd> = {
  help: {
    desc: "Show this help",
    run: () =>
      c("1;36", "Web Dock shell — available commands") +
      "\n\n" +
      Object.entries(COMMANDS)
        .map(([k, v]) => `  ${c("32", k.padEnd(11))} ${v.desc}`)
        .join("\n") +
      "\n\n" +
      c(
        "90",
        "Tips: use | to pipe, > and >> to redirect, Tab to complete, ↑/↓ for history.",
      ),
  },
  ls: {
    desc: "List directory contents  (-l long, -a all)",
    run: (args, ctx) => {
      const { f, rest } = flags(args);
      const targets = rest.length ? rest : ["."];
      const out: string[] = [];
      for (const t of targets) {
        const p = abs(ctx, t);
        const n = getNode(p);
        if (!n)
          throw new Error(
            `ls: cannot access '${t}': No such file or directory`,
          );
        const entries =
          n.type === "dir"
            ? listDir(p)
            : [{ name: basename(p), path: p, node: n }];
        const shown = entries.filter(
          (e) => f.has("a") || !e.name.startsWith("."),
        );
        if (targets.length > 1) out.push(c("1", t + ":"));
        const colorName = (name: string, node: FSNode) =>
          node.type === "dir"
            ? c("1;34", name)
            : name.endsWith(".app")
              ? c("36", name)
              : name.endsWith(".html")
                ? c("33", name)
                : name;
        if (f.has("l")) {
          for (const e of shown) {
            const size = e.node.type === "file" ? sizeOf(e.node) : 4096;
            out.push(
              `${permissions(e.node)} webdock ${String(size).padStart(7)} ${fmtDate(e.node.modified)} ${colorName(e.name, e.node)}`,
            );
          }
        } else out.push(shown.map((e) => colorName(e.name, e.node)).join("  "));
      }
      return out.join("\n");
    },
  },
  cd: {
    desc: "Change directory",
    run: (args, ctx) => {
      const p = abs(ctx, args[0] ?? "~");
      if (!getNode(p))
        throw new Error(`cd: ${args[0]}: No such file or directory`);
      if (!isDir(p)) throw new Error(`cd: ${args[0]}: Not a directory`);
      ctx.setCwd(p);
    },
  },
  pwd: { desc: "Print working directory", run: (_a, ctx) => ctx.cwd },
  echo: { desc: "Print text", run: (args) => args.join(" ") },
  cat: {
    desc: "Print files (or piped input)",
    run: (args, ctx, stdin) => {
      if (!args.length) return stdin ?? "";
      return args
        .map((a) => readFile(abs(ctx, a)).replace(/\n$/, ""))
        .join("\n");
    },
  },
  mkdir: {
    desc: "Create directories  (-p parents)",
    run: (args, ctx) => {
      const { f, rest } = flags(args);
      if (!rest.length) throw new Error("mkdir: missing operand");
      rest.forEach((a) => mkdir(abs(ctx, a), f.has("p")));
    },
  },
  touch: {
    desc: "Create empty files",
    run: (args, ctx) => {
      if (!args.length) throw new Error("touch: missing file operand");
      args.forEach((a) => {
        const p = abs(ctx, a);
        if (!exists(p)) writeFile(p, "");
      });
    },
  },
  rm: {
    desc: "Remove files  (-r recursive)",
    run: (args, ctx) => {
      const { f, rest } = flags(args);
      if (!rest.length) throw new Error("rm: missing operand");
      rest.forEach((a) => {
        const p = abs(ctx, a);
        const n = getNode(p);
        if (!n) {
          if (!f.has("f"))
            throw new Error(
              `rm: cannot remove '${a}': No such file or directory`,
            );
          return;
        }
        if (n.type === "dir" && !f.has("r") && !f.has("R"))
          throw new Error(`rm: cannot remove '${a}': Is a directory (use -r)`);
        remove(p);
      });
    },
  },
  mv: {
    desc: "Move or rename",
    run: (args, ctx) => {
      if (args.length < 2) throw new Error("mv: missing destination operand");
      const dst = abs(ctx, args[args.length - 1]);
      args.slice(0, -1).forEach((a) => move(abs(ctx, a), dst));
    },
  },
  cp: {
    desc: "Copy files and folders",
    run: (args, ctx) => {
      const { f, rest } = flags(args);
      if (rest.length < 2) throw new Error("cp: missing destination operand");
      const dst = abs(ctx, rest[rest.length - 1]);
      rest.slice(0, -1).forEach((a) => {
        if (isDir(abs(ctx, a)) && !f.has("r") && !f.has("R"))
          throw new Error("cp: use -r to copy a directory");
        copy(abs(ctx, a), dst);
      });
    },
  },
  tree: {
    desc: "Show a directory tree",
    run: (args, ctx) =>
      c("1;34", args[0] ?? ".") +
      "\n" +
      treeLines(abs(ctx, args[0] ?? ".")).join("\n"),
  },
  grep: {
    desc: "Search text  (-i ignore case, -n line numbers)",
    run: (args, ctx, stdin) => {
      const { f, rest } = flags(args);
      const pat = rest[0];
      if (!pat) throw new Error("grep: missing pattern");
      let re: RegExp;
      try {
        re = new RegExp(pat, f.has("i") ? "i" : "");
      } catch {
        throw new Error("grep: invalid pattern");
      }
      const sources =
        rest.length > 1
          ? rest.slice(1).map((a) => ({ name: a, text: readFile(abs(ctx, a)) }))
          : [{ name: "", text: stdin ?? "" }];
      const out: string[] = [];
      for (const s of sources) {
        s.text.split("\n").forEach((line, i) => {
          if (re.test(stripAnsi(line)))
            out.push(
              (sources.length > 1 ? c("35", s.name) + ":" : "") +
                (f.has("n") ? c("32", String(i + 1)) + ":" : "") +
                line,
            );
        });
      }
      return out.join("\n");
    },
  },
  head: {
    desc: "First lines of input  (-n N)",
    run: (args, ctx, stdin) => {
      const ni = args.indexOf("-n");
      const n = ni >= 0 ? parseInt(args[ni + 1]) || 10 : 10;
      const file = args.filter(
        (a, i) => ni < 0 || (a !== "-n" && i !== ni + 1),
      )[0];
      return (file ? readFile(abs(ctx, file)) : (stdin ?? ""))
        .split("\n")
        .slice(0, n)
        .join("\n");
    },
  },
  tail: {
    desc: "Last lines of input  (-n N)",
    run: (args, ctx, stdin) => {
      const ni = args.indexOf("-n");
      const n = ni >= 0 ? parseInt(args[ni + 1]) || 10 : 10;
      const file = args.filter(
        (a, i) => ni < 0 || (a !== "-n" && i !== ni + 1),
      )[0];
      const lines = (file ? readFile(abs(ctx, file)) : (stdin ?? ""))
        .replace(/\n$/, "")
        .split("\n");
      return lines.slice(-n).join("\n");
    },
  },
  wc: {
    desc: "Count lines, words, chars",
    run: (args, ctx, stdin) => {
      const text = args[0] ? readFile(abs(ctx, args[0])) : (stdin ?? "");
      const lines = text ? text.replace(/\n$/, "").split("\n").length : 0;
      return `${lines} ${text.trim() ? text.trim().split(/\s+/).length : 0} ${text.length}`;
    },
  },
  sort: {
    desc: "Sort lines  (-r reverse)",
    run: (args, ctx, stdin) => {
      const { f, rest } = flags(args);
      const lines = (rest[0] ? readFile(abs(ctx, rest[0])) : (stdin ?? ""))
        .replace(/\n$/, "")
        .split("\n")
        .sort((a, b) => a.localeCompare(b));
      return (f.has("r") ? lines.reverse() : lines).join("\n");
    },
  },
  uniq: {
    desc: "Remove adjacent duplicate lines",
    run: (_a, _c, stdin) =>
      (stdin ?? "")
        .split("\n")
        .filter((l, i, arr) => i === 0 || l !== arr[i - 1])
        .join("\n"),
  },
  clear: { desc: "Clear the screen", run: (_a, ctx) => ctx.clear() },
  date: {
    desc: "Show the current date and time",
    run: () => new Date().toString(),
  },
  whoami: { desc: "Print the current user", run: () => "webdock" },
  hostname: { desc: "Print the hostname", run: () => "webdock" },
  uname: {
    desc: "System information  (-a all)",
    run: (args) =>
      args.includes("-a")
        ? `Web Dock 1.0-cirrus webdock ${navigator.platform || "web"} BrowserKernel`
        : "Web Dock",
  },
  uptime: {
    desc: "How long the system has been running",
    run: () => `up ${uptimeStr()}, ${os.get().windows.length} windows open`,
  },
  df: {
    desc: "Disk usage",
    run: () => {
      const used = totalSize();
      return `Filesystem      Size     Used    Avail   Use%\nwebdockfs     ${formatSize(STORAGE_LIMIT).padStart(7)} ${formatSize(used).padStart(8)} ${formatSize(Math.max(0, STORAGE_LIMIT - used)).padStart(8)}   ${Math.round((used / STORAGE_LIMIT) * 100)}%`;
    },
  },
  free: {
    desc: "Memory usage",
    run: () => {
      const mem = (performance as any).memory;
      const used = mem ? mem.usedJSHeapSize : 48 * 1024 * 1024;
      const total = mem ? mem.jsHeapSizeLimit : 2048 * 1024 * 1024;
      return `          total       used       free\nMem:  ${formatSize(total).padStart(9)} ${formatSize(used).padStart(10)} ${formatSize(total - used).padStart(10)}`;
    },
  },
  env: {
    desc: "Print environment variables",
    run: (_a, ctx) =>
      Object.entries(ctx.env)
        .map(([k, v]) => `${k}=${v}`)
        .join("\n"),
  },
  history: {
    desc: "Show command history",
    run: (_a, ctx) =>
      ctx.history
        .map((h, i) => `${String(i + 1).padStart(4)}  ${h}`)
        .join("\n"),
  },
  apps: {
    desc: "List installed applications",
    run: () =>
      APP_LIST.map((a) => `${c("32", a.id.padEnd(12))} ${a.name}`).join("\n"),
  },
  open: {
    desc: "Open an app, file or folder",
    run: (args, ctx) => {
      const t = args[0];
      if (!t) throw new Error("usage: open <app | file | folder>");
      const app = APP_LIST.find(
        (a) =>
          a.id === t.toLowerCase() || a.name.toLowerCase() === t.toLowerCase(),
      );
      if (app) {
        openApp(app.id);
        return `Opening ${app.name}…`;
      }
      const p = abs(ctx, t);
      if (!exists(p))
        throw new Error(`open: '${t}': no such app, file or folder`);
      openPath(p);
      return `Opening ${basename(p)}…`;
    },
  },
  edit: {
    desc: "Edit a file in Notepad",
    run: (args, ctx) => {
      const p = args[0] ? abs(ctx, args[0]) : undefined;
      if (p && !exists(p)) writeFile(p, "");
      openApp("notepad", p ? { path: p } : {});
    },
  },
  ps: {
    desc: "List running processes",
    run: () => {
      const rows = os
        .get()
        .windows.map(
          (w) =>
            `${String(w.pid).padStart(6)}  ${w.appId.padEnd(12)} ${w.title}`,
        );
      return [
        c("1", "   PID  APP          TITLE"),
        `     1  ${"webdock-init".padEnd(12)} (system)`,
        `    42  ${"wm".padEnd(12)} (window manager)`,
        ...rows,
      ].join("\n");
    },
  },
  kill: {
    desc: "End a process by PID",
    run: (args) => {
      const pid = parseInt(args[0]);
      const w = os.get().windows.find((x) => x.pid === pid);
      if (!w) throw new Error(`kill: (${args[0]}) - No such process`);
      forceClose(w.id);
      return `Terminated ${w.title}`;
    },
  },
  theme: {
    desc: "Set theme: dark | light | toggle",
    run: (args) => {
      const cur = os.get().settings.theme;
      const t =
        args[0] === "toggle" || !args[0]
          ? cur === "dark"
            ? "light"
            : "dark"
          : args[0];
      if (t !== "dark" && t !== "light")
        throw new Error("usage: theme [dark|light|toggle]");
      setSettings({ theme: t });
      return `Theme set to ${t}`;
    },
  },
  accent: {
    desc: "Set accent color, e.g. accent #ff5c8a",
    run: (args) => {
      if (!/^#[0-9a-f]{6}$/i.test(args[0] ?? ""))
        throw new Error("usage: accent #rrggbb");
      setSettings({ accent: args[0] });
      return `Accent color set to ${args[0]}`;
    },
  },
  wallpaper: {
    desc: "List or set wallpapers: wallpaper <id>",
    run: (args) => {
      if (!args[0])
        return WALLPAPERS.map(
          (w) => `${c("32", w.id.padEnd(10))} ${w.name}`,
        ).join("\n");
      if (!WALLPAPERS.some((w) => w.id === args[0]))
        throw new Error(`wallpaper: unknown id '${args[0]}'`);
      setSettings({ wallpaper: args[0] });
      return `Wallpaper set to ${args[0]}`;
    },
  },
  calc: {
    desc: "Evaluate a mathematical expression",
    run: (args) => String(evaluateMath(args.join(" "))),
  },
  cowsay: {
    desc: "A talking cow",
    run: (args, _c, stdin) =>
      cowsay(args.join(" ") || stdin || "Moo! Welcome to Web Dock."),
  },
  fortune: {
    desc: "Print a random fortune",
    run: () => FORTUNES[Math.floor(Math.random() * FORTUNES.length)],
  },
  neofetch: {
    desc: "System information",
    run: () => {
      const s = os.get();
      const logo = [
        "      .--.      ",
        "   .-(    ).    ",
        " (___.__)__)    ",
        "  ~  ~  ~  ~    ",
        "                ",
      ];
      const info = [
        `${c("1;36", "webdock")}@${c("1;36", "webdock")}`,
        "-----------",
        `${c("1;34", "OS")}: Web Dock 2.0`,
        `${c("1;34", "Host")}: ${navigator.platform || "Web browser"}`,
        `${c("1;34", "Uptime")}: ${uptimeStr()}`,
        `${c("1;34", "Shell")}: zsh-web`,
        `${c("1;34", "Resolution")}: ${window.innerWidth}x${window.innerHeight}`,
        `${c("1;34", "Theme")}: ${s.settings.theme} / ${s.settings.accent}`,
        `${c("1;34", "Windows")}: ${s.windows.length}`,
        `${c("1;34", "CPU")}: ${navigator.hardwareConcurrency || 4} cores`,
        `${c("1;34", "Memory")}: ${(navigator as any).deviceMemory ? (navigator as any).deviceMemory + " GB" : "n/a"}`,
        "",
        "\x1b[40m   \x1b[41m   \x1b[42m   \x1b[43m   \x1b[44m   \x1b[45m   \x1b[46m   \x1b[47m   \x1b[0m",
      ];
      const lines: string[] = [];
      for (let i = 0; i < Math.max(logo.length, info.length); i++)
        lines.push(
          c("1;36", (logo[i] ?? "                ").padEnd(18)) +
            (info[i] ?? ""),
        );
      return lines.join("\n");
    },
  },
  sleep: {
    desc: "Wait for N seconds",
    run: (args) =>
      new Promise((r) =>
        setTimeout(() => r(), Math.min(10, parseFloat(args[0]) || 1) * 1000),
      ),
  },
  lock: { desc: "Lock the screen", run: () => powerAction("lock") },
  reboot: { desc: "Restart Web Dock", run: () => powerAction("restart") },
  shutdown: { desc: "Power off", run: () => powerAction("shutdown") },
  exit: {
    desc: "Close this terminal",
    run: (_a, ctx) => forceClose(ctx.winId),
  },
};
COMMANDS.dir = COMMANDS.ls;
COMMANDS.cls = COMMANDS.clear;
COMMANDS.logout = { desc: "Sign out", run: () => powerAction("signout") };

/* tokenizer: supports quotes, escapes, $VARS, pipes and redirects */
export interface Tok {
  t: string;
  op?: boolean;
}
export function tokenize(line: string, env: Record<string, string>): Tok[] {
  const toks: Tok[] = [];
  let cur = "";
  let has = false;
  let q: string | null = null;
  const flush = () => {
    if (has) toks.push({ t: cur });
    cur = "";
    has = false;
  };
  const expand = (s: string, i: number) => {
    const m = /^\$(\w+|\{\w+\})/.exec(s.slice(i));
    if (!m) return null;
    const name = m[1].replace(/[{}]/g, "");
    return { val: env[name] ?? "", len: m[0].length };
  };
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === q) q = null;
      else if (ch === "$" && q === '"') {
        const e = expand(line, i);
        if (e) {
          cur += e.val;
          i += e.len - 1;
        } else cur += ch;
      } else cur += ch;
    } else if (ch === '"' || ch === "'") {
      q = ch;
      has = true;
    } else if (ch === "\\" && i + 1 < line.length) {
      cur += line[++i];
      has = true;
    } else if (/\s/.test(ch)) flush();
    else if (ch === ";") {
      flush();
      toks.push({ t: ";", op: true });
    } else if (ch === "&" && line[i + 1] === "&") {
      flush();
      i++;
      toks.push({ t: "&&", op: true });
    } else if (ch === "|") {
      flush();
      toks.push({ t: "|", op: true });
    } else if (ch === ">") {
      flush();
      if (line[i + 1] === ">") {
        i++;
        toks.push({ t: ">>", op: true });
      } else toks.push({ t: ">", op: true });
    } else if (ch === "$") {
      const e = expand(line, i);
      if (e) {
        cur += e.val;
        i += e.len - 1;
        has = true;
      } else {
        cur += ch;
        has = true;
      }
    } else {
      cur += ch;
      has = true;
    }
  }
  if (q) throw new Error("unterminated quote");
  flush();
  return toks;
}

COMMANDS.rmdir = {
  desc: "Remove empty directories",
  run: (args, ctx) => {
    if (!args.length) throw new Error("rmdir: missing directory");
    args.forEach((a) => {
      const p = abs(ctx, a);
      if (!isDir(p)) throw new Error(`rmdir: ${a}: Not a directory`);
      if (listDir(p).length)
        throw new Error(`rmdir: ${a}: Directory not empty`);
      remove(p);
    });
  },
};
COMMANDS.chmod = {
  desc: "Change permission metadata: chmod 755 file",
  run: (args, ctx) => {
    if (args.length < 2) throw new Error("usage: chmod 755 file");
    args.slice(1).forEach((p) => chmod(abs(ctx, p), args[0]));
  },
};
COMMANDS.find = {
  desc: "Find files: find [path] -name '*.txt' -type f",
  run: (args, ctx) => {
    const start = abs(ctx, args[0] && !args[0].startsWith("-") ? args[0] : ".");
    if (!exists(start)) throw new Error("find: no such directory");
    const ni = args.indexOf("-name"),
      ti = args.indexOf("-type");
    const pattern = ni >= 0 ? args[ni + 1] : "*";
    const type = ti >= 0 ? args[ti + 1] : null;
    const regex = new RegExp(
      "^" +
        pattern
          .replace(/[.+^${}()|[\]\\]/g, "\\$&")
          .replace(/\*/g, ".*")
          .replace(/\?/g, ".") +
        "$",
    );
    const out: string[] = [];
    const walk = (p: string) => {
      const n = getNode(p)!;
      if (
        regex.test(basename(p)) &&
        (!type || type === (n.type === "dir" ? "d" : "f"))
      )
        out.push(p);
      if (n.type === "dir") listDir(p).forEach((e) => walk(e.path));
    };
    walk(start);
    return out.join("\n");
  },
};
COMMANDS.export = {
  desc: "Persist an environment variable: export NAME=value",
  run: (args, ctx) => {
    if (!args.length)
      return Object.entries(ctx.env)
        .map(([k, v]) => `export ${k}=${v}`)
        .join("\n");
    for (const a of args) {
      const m = /^([A-Za-z_]\w*)=(.*)$/s.exec(a);
      if (!m) throw new Error("usage: export NAME=value");
      ctx.env[m[1]] = m[2];
    }
    saveShell("env", ctx.env);
  },
};
COMMANDS.unset = {
  desc: "Remove environment variables or aliases",
  run: (args, ctx) => {
    const target = args[0] === "-f" ? ctx.aliases : ctx.env;
    (args[0] === "-f" ? args.slice(1) : args).forEach((k) => delete target[k]);
    saveShell(args[0] === "-f" ? "aliases" : "env", target);
  },
};
COMMANDS.alias = {
  desc: "Persist aliases: alias ll='ls -la'",
  run: (args, ctx) => {
    if (!args.length)
      return Object.entries(ctx.aliases)
        .map(([k, v]) => `alias ${k}='${v}'`)
        .join("\n");
    for (const a of args) {
      const m = /^(\w+)=(.*)$/s.exec(a);
      if (!m) {
        if (ctx.aliases[a]) return `${a}='${ctx.aliases[a]}'`;
        throw new Error("usage: alias name='command'");
      }
      ctx.aliases[m[1]] = m[2];
    }
    saveShell("aliases", ctx.aliases);
  },
};
COMMANDS.nano = {
  desc: "Inline text editor (Ctrl+O save, Ctrl+X exit)",
  run: (args, ctx) => {
    const p = abs(ctx, args[0] || "Untitled.txt");
    if (isDir(p)) throw new Error("nano: path is a directory");
    ctx.editor(p);
  },
};
COMMANDS.vi = COMMANDS.nano;
COMMANDS.vim = COMMANDS.nano;
COMMANDS.sh = {
  desc: "Run a multi-line virtual shell script",
  run: async (args, ctx) => {
    if (!args[0]) throw new Error("usage: sh file.sh");
    const lines = readFile(abs(ctx, args[0])).split(/\r?\n/);
    let ok = true;
    for (const raw of lines) {
      if (ctx.signal.aborted) throw new Error("Interrupted");
      const line = raw.trim();
      if (line && !line.startsWith("#")) ok = await ctx.run(line);
    }
    if (!ok) throw new Error("script finished with an error");
  },
};
COMMANDS.cal = {
  desc: "Show a monthly calendar: cal [month] [year]",
  run: (args) => {
    const now = new Date(),
      m = args[0] ? +args[0] - 1 : now.getMonth(),
      y = args[1] ? +args[1] : now.getFullYear();
    if (m < 0 || m > 11 || !Number.isInteger(y))
      throw new Error("usage: cal [1-12] [year]");
    const d = new Date(y, m, 1),
      out = [
        c("1;36", d.toLocaleDateString([], { month: "long", year: "numeric" })),
        "Su Mo Tu We Th Fr Sa",
      ];
    let row = "   ".repeat(d.getDay());
    const count = new Date(y, m + 1, 0).getDate();
    for (let i = 1; i <= count; i++) {
      row += String(i).padStart(2) + " ";
      if ((d.getDay() + i) % 7 === 0 || i === count) {
        out.push(row);
        row = "";
      }
    }
    return out.join("\n");
  },
};
COMMANDS.calc = {
  desc: "Evaluate math: calc 'sqrt(81)+2^3'",
  run: (args, _ctx, stdin) =>
    String(evaluateMath(args.join(" ") || stdin || "")),
};
COMMANDS.bc = COMMANDS.calc;
COMMANDS.wallpaper = {
  desc: "wallpaper [preset name|url URL|live aurora|dynamic]",
  run: (args) => {
    if (!args.length)
      return (
        WALLPAPERS.map((w) => `${w.id.padEnd(13)} ${w.name}`).join("\n") +
        "\n\nwallpaper preset sonoma\nwallpaper live aurora|mesh|matrix|starfield\nwallpaper url https://example.com/image.jpg\nwallpaper dynamic"
      );
    let id = args[0] === "preset" ? args[1] : args[0];
    if (id === "live") {
      const kind = args[1] || "aurora";
      if (!["aurora", "mesh", "matrix", "starfield"].includes(kind))
        throw new Error("Unknown live wallpaper");
      id = `live:${kind}`;
    } else if (id === "url") {
      const u = validURL(args[1] || "");
      if (!u) throw new Error("Enter a full HTTP(S) URL");
      id = /\.(mp4|webm)(\?|$)/i.test(u) ? `video:${u}` : `url:${u}`;
    } else if (validURL(id || "")) id = `url:${id}`;
    else if (id !== "dynamic" && !WALLPAPERS.some((w) => w.id === id))
      throw new Error("Unknown preset; use wallpaper to list presets");
    setSettings({ wallpaper: id });
    return `Wallpaper changed to ${id}`;
  },
};
COMMANDS.open = {
  desc: "Open an application, URL, file, or folder",
  run: (args, ctx) => {
    const t = args.join(" ");
    if (!t) throw new Error("usage: open app|url|path");
    const url = validURL(t);
    if (url) {
      openApp("browser", { url });
      return;
    }
    const aliases: Record<string, string> = {
      finder: "files",
      explorer: "files",
      textedit: "notepad",
      chrome: "browser",
      preview: "viewer",
      activity: "taskmanager",
    };
    const id =
      aliases[t.toLowerCase().replace(/\.app$/, "")] ||
      t.toLowerCase().replace(/\.app$/, "");
    const app = APP_LIST.find(
      (a) => a.id === id || a.name.toLowerCase() === t.toLowerCase(),
    );
    if (app) {
      openApp(app.id);
      return;
    }
    const craft = CRAFT_APPS.find(
      (a) => a.id === id || a.name.toLowerCase() === t.toLowerCase(),
    );
    if (craft) {
      launchCraft(craft.id);
      return;
    }
    const p = abs(ctx, t);
    if (!exists(p)) throw new Error(`open: ${t}: not found`);
    openPath(p);
  },
};
COMMANDS.curl = {
  desc: "Fetch a public URL; -I for HTTP headers (CORS applies)",
  run: async (args, ctx) => {
    if (!os.get().settings.wifi)
      throw new Error("Network paused in Control Center");
    const raw = args.find((a) => !a.startsWith("-"));
    const url = raw && validURL(raw);
    if (!url) throw new Error("usage: curl [-I] https://api.example.com");
    try {
      const r = await fetch(url, {
        method: args.includes("-I") ? "HEAD" : "GET",
        signal: ctx.signal,
      });
      if (args.includes("-I"))
        return (
          `HTTP ${r.status} ${r.statusText}\n` +
          [...r.headers].map(([k, v]) => `${k}: ${v}`).join("\n")
        );
      const text = await r.text();
      return text.length > 150000
        ? text.slice(0, 150000) + "\n[Output truncated]"
        : text;
    } catch (e) {
      if (ctx.signal.aborted) throw new Error("Interrupted");
      throw new Error(
        `curl: ${String((e as Error).message)}. The server must permit CORS for this origin; browser security cannot be bypassed.`,
      );
    }
  },
};
COMMANDS.fetch = COMMANDS.curl;
COMMANDS.ping = {
  desc: "Measure actual HTTP round-trip time (not ICMP)",
  run: async (args, ctx) => {
    if (!args[0]) throw new Error("usage: ping host");
    if (!os.get().settings.wifi) throw new Error("Network paused");
    const url = validURL(args[0]) || validURL(`https://${args[0]}`);
    if (!url) throw new Error("Invalid host");
    const out = [`HTTP latency to ${url} (browser requests, not ICMP)`];
    for (let i = 0; i < 3; i++) {
      const start = performance.now();
      await fetch(url, {
        method: "HEAD",
        mode: "no-cors",
        cache: "no-store",
        signal: ctx.signal,
      });
      out.push(
        `request=${i + 1} time=${(performance.now() - start).toFixed(1)} ms`,
      );
    }
    return out.join("\n");
  },
};
COMMANDS.battery = {
  desc: "Read real Battery Status API data",
  run: async () => {
    if (!(navigator as any).getBattery)
      return "Battery data is not exposed by this browser. Try a compatible Chromium browser in a secure context.";
    const b = await (navigator as any).getBattery();
    return `Battery: ${Math.round(b.level * 100)}%\nCharging: ${b.charging ? "yes" : "no"}\n${Number.isFinite(b.dischargingTime) ? `Time remaining: ${Math.round(b.dischargingTime / 60)} min` : "Time remaining: not reported"}`;
  },
};
COMMANDS.neofetch = {
  desc: "Real browser and hardware information",
  run: () => {
    const mem = (performance as any).memory;
    const logo = [
      " __      __  ___  ",
      " \\ \\ /\\ / / |   ",
      "  \\ V  V /  |__ ",
      "   \\_/\\_/   |__|",
      "   W E B  D O C K",
    ];
    const info = [
      `${c("1;35", "webdock@localhost")}`,
      "-----------------------------",
      "OS: Web Dock 2.0 (browser desktop)",
      `Platform: ${navigator.platform}`,
      `Cores: ${navigator.hardwareConcurrency || "Not reported"}`,
      `Resolution: ${innerWidth} x ${innerHeight} @ ${devicePixelRatio}x`,
      `Memory: ${(navigator as any).deviceMemory ? (navigator as any).deviceMemory + " GB reported" : "Not exposed"}`,
      `JS heap: ${mem ? formatSize(mem.usedJSHeapSize) : "Not exposed"}`,
      `Browser: ${navigator.userAgent}`,
      `Uptime: ${uptimeStr()}`,
    ];
    return info
      .map((line, i) => c("35", (logo[i] || "").padEnd(24)) + line)
      .join("\n");
  },
};
COMMANDS.sysinfo = COMMANDS.neofetch;
COMMANDS.free = {
  desc: "Real JS heap memory, when exposed",
  run: () => {
    const mem = (performance as any).memory;
    return mem
      ? `JS used: ${formatSize(mem.usedJSHeapSize)}\nJS limit: ${formatSize(mem.jsHeapSizeLimit)}`
      : "This browser does not expose heap memory. Per-process native memory is unavailable to websites.";
  },
};
COMMANDS.sleep = {
  desc: "Wait N seconds (Ctrl+C to interrupt)",
  run: (args, ctx) =>
    new Promise<void>((resolve, reject) => {
      const t = setTimeout(
        resolve,
        Math.max(0, Math.min(3600, Number(args[0]) || 1)) * 1000,
      );
      ctx.signal.addEventListener(
        "abort",
        () => {
          clearTimeout(t);
          reject(new Error("Interrupted"));
        },
        { once: true },
      );
    }),
};

import { saveJSON as saveShellJSON, safeURL as validURL } from "./persist";
import { calculate as evaluateMath } from "./math";
import { CRAFT_APPS } from "./catalog";
import { launchCraft } from "../apps/ArtCraft";
import { HOST_MOUNT, hostFSStore, mountHostDirectory } from "./hostFS";

COMMANDS.mount = {
  desc: "Mount a folder from your computer into /mnt/host",
  run: async (args, ctx) => {
    const mounts = hostFSStore.get().mounts;
    if (args.includes("-l") || (!args.length && mounts.length > 0)) {
      const list = mounts
        .map(
          (m) =>
            `${c("32", m.name)} on ${c("1;34", m.mountPath)} type hostfs (${m.mode}, ${m.fileCount} files)`,
        )
        .join("\n");
      return (
        (list ? list + "\n" : "") +
        `webdockfs on / type localStorage (rw)\nUse 'mount pick' to connect another computer folder into ${HOST_MOUNT}.`
      );
    }
    const mounted = await mountHostDirectory();
    if (!mounted) {
      openApp("files", { path: HOST_MOUNT });
      return `Opened Finder at ${HOST_MOUNT} to connect your computer files.`;
    }
    ctx.setCwd(mounted);
    return `Mounted computer folder at ${mounted}`;
  },
};

const saveShell = (key: string, value: unknown) =>
  saveShellJSON(`shell.${key}`, value);
export async function executeShell(
  line: string,
  ctx: Ctx,
  depth = 0,
): Promise<boolean> {
  if (depth > 12) throw new Error("Shell recursion limit reached");
  // Split chains before expansion so variables exported by one group exist in the next.
  const groups: { line: string; join: string }[] = [];
  let start = 0,
    quote = "",
    escaped = false,
    join = ";";
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      escaped = true;
      continue;
    }
    if (quote) {
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === ";" || (ch === "&" && line[i + 1] === "&")) {
      groups.push({ line: line.slice(start, i), join });
      join = ch === ";" ? ";" : "&&";
      if (ch === "&") i++;
      start = i + 1;
    }
  }
  groups.push({ line: line.slice(start), join });
  let ok = true;
  for (const group of groups) {
    if (
      !group.line.trim() ||
      group.line.trim().startsWith("#") ||
      (group.join === "&&" && !ok)
    )
      continue;
    if (ctx.signal.aborted) throw new Error("Interrupted");
    try {
      const toks = tokenize(group.line, { ...ctx.env, PWD: ctx.cwd });
      const stages: {
        args: string[];
        redirect?: { path: string; append: boolean };
      }[] = [{ args: [] }];
      for (let i = 0; i < toks.length; i++) {
        const t = toks[i];
        if (t.op && t.t === "|") stages.push({ args: [] });
        else if (t.op && [">", ">>"].includes(t.t)) {
          const target = toks[++i];
          if (!target || target.op)
            throw new Error("Syntax error near redirect");
          stages[stages.length - 1].redirect = {
            path: target.t,
            append: t.t === ">>",
          };
        } else stages[stages.length - 1].args.push(t.t);
      }
      let stdin: string | null = null;
      ok = true;
      for (let i = 0; i < stages.length; i++) {
        const stage = stages[i];
        let [name, ...args] = stage.args;
        if (!name) throw new Error("Missing command near pipe");
        let n = 0;
        const seen = new Set<string>();
        while (ctx.aliases[name] && n++ < 10) {
          if (seen.has(name)) throw new Error("Recursive alias");
          seen.add(name);
          const expanded = tokenize(ctx.aliases[name], ctx.env).map((t) => t.t);
          [name, ...args] = [...expanded, ...args];
        }
        const command = name.startsWith("./") ? COMMANDS.sh : COMMANDS[name];
        if (!command) throw new Error(`zsh: command not found: ${name}`);
        if (name.startsWith("./")) args = [name, ...args];
        const value = await command.run(
          args,
          {
            ...ctx,
            run: (scriptLine) => executeShell(scriptLine, ctx, depth + 1),
          },
          stdin,
        );
        if (ctx.signal.aborted) throw new Error("Interrupted");
        const text = typeof value === "string" ? value : "";
        if (stage.redirect)
          writeFile(
            abs(ctx, stage.redirect.path),
            stripAnsi(text) + (text ? "\n" : ""),
            stage.redirect.append,
          );
        stdin = stripAnsi(text);
        if (
          i === stages.length - 1 &&
          !stage.redirect &&
          typeof value === "string"
        )
          shellOutput(ctx.outputId || ctx.winId, value);
      }
    } catch (error) {
      if (ctx.signal.aborted) throw error;
      ok = false;
      shellOutput(ctx.outputId || ctx.winId, c("31", (error as Error).message));
    }
  }
  return ok;
}
const outputs = new Map<string, (text: string) => void>();
export function registerOutput(id: string, fn: (text: string) => void) {
  outputs.set(id, fn);
  return () => {
    outputs.delete(id);
  };
}
export function shellOutput(id: string, text: string) {
  outputs.get(id)?.(text);
}
