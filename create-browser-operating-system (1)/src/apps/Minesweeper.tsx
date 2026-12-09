import { useEffect, useRef, useState } from "react";
import { Bomb, Flag, Frown, Smile, Timer, PartyPopper } from "lucide-react";
import type { AppProps } from "../os/store";
import { sfx } from "../os/sound";
import { cn } from "../utils/cn";

interface Cell {
  mine: boolean;
  open: boolean;
  flag: boolean;
  n: number;
}
type Status = "ready" | "playing" | "won" | "lost";

const LEVELS = {
  Beginner: { rows: 9, cols: 9, mines: 10 },
  Intermediate: { rows: 12, cols: 12, mines: 24 },
  Expert: { rows: 16, cols: 16, mines: 40 },
} as const;
type Level = keyof typeof LEVELS;

const NUM_COLOR = [
  "",
  "text-blue-400",
  "text-green-400",
  "text-red-400",
  "text-violet-400",
  "text-amber-500",
  "text-teal-400",
  "text-fg",
  "text-muted",
];

const blank = (rows: number, cols: number): Cell[][] =>
  Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({
      mine: false,
      open: false,
      flag: false,
      n: 0,
    })),
  );

function neighbors(r: number, c: number, rows: number, cols: number) {
  const out: [number, number][] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nc >= 0 && nr < rows && nc < cols) out.push([nr, nc]);
    }
  return out;
}

export default function Minesweeper(_: AppProps) {
  const [level, setLevel] = useState<Level>("Beginner");
  const { rows, cols, mines } = LEVELS[level];
  const [board, setBoard] = useState<Cell[][]>(() => blank(rows, cols));
  const [status, setStatus] = useState<Status>("ready");
  const [time, setTime] = useState(0);
  const [flagMode, setFlagMode] = useState(false);
  const longPress = useRef<number | undefined>(undefined);
  const didLong = useRef(false);

  const flags = board.flat().filter((c) => c.flag).length;

  useEffect(() => {
    if (status !== "playing") return;
    const t = window.setInterval(
      () => setTime((x) => Math.min(999, x + 1)),
      1000,
    );
    return () => window.clearInterval(t);
  }, [status]);

  const reset = (lv: Level = level) => {
    const l = LEVELS[lv];
    setLevel(lv);
    setBoard(blank(l.rows, l.cols));
    setStatus("ready");
    setTime(0);
  };

  const plant = (b: Cell[][], safeR: number, safeC: number) => {
    const safe = new Set([
      `${safeR},${safeC}`,
      ...neighbors(safeR, safeC, rows, cols).map(([r, c]) => `${r},${c}`),
    ]);
    let placed = 0;
    while (placed < mines) {
      const r = Math.floor(Math.random() * rows);
      const c = Math.floor(Math.random() * cols);
      if (b[r][c].mine || safe.has(`${r},${c}`)) continue;
      b[r][c].mine = true;
      placed++;
    }
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++)
        b[r][c].n = neighbors(r, c, rows, cols).filter(
          ([nr, nc]) => b[nr][nc].mine,
        ).length;
  };

  const reveal = (b: Cell[][], r: number, c: number) => {
    const stack: [number, number][] = [[r, c]];
    while (stack.length) {
      const [cr, cc] = stack.pop()!;
      const cell = b[cr][cc];
      if (cell.open || cell.flag) continue;
      cell.open = true;
      if (cell.n === 0 && !cell.mine)
        neighbors(cr, cc, rows, cols).forEach(([nr, nc]) =>
          stack.push([nr, nc]),
        );
    }
  };

  const finishCheck = (b: Cell[][]) => {
    const won = b.flat().every((c) => c.mine || c.open);
    if (won) {
      b.flat().forEach((c) => {
        if (c.mine) c.flag = true;
      });
      setStatus("won");
      sfx.win();
    }
  };

  const toggleFlag = (r: number, c: number) => {
    if (status === "won" || status === "lost") return;
    const b = board.map((row) => row.map((x) => ({ ...x })));
    if (b[r][c].open) return;
    b[r][c].flag = !b[r][c].flag;
    setBoard(b);
    sfx.click();
  };

  const openCell = (r: number, c: number) => {
    if (status === "won" || status === "lost") return;
    const b = board.map((row) => row.map((x) => ({ ...x })));
    const cell = b[r][c];
    if (cell.flag) return;
    if (status === "ready") {
      plant(b, r, c);
      setStatus("playing");
    }
    if (cell.open) {
      // chord: open neighbors if flags match
      const ns = neighbors(r, c, rows, cols);
      if (
        cell.n > 0 &&
        ns.filter(([nr, nc]) => b[nr][nc].flag).length === cell.n
      ) {
        ns.forEach(([nr, nc]) => {
          if (!b[nr][nc].flag && !b[nr][nc].open) {
            reveal(b, nr, nc);
          }
        });
      } else return;
    } else reveal(b, r, c);

    if (b.flat().some((x) => x.mine && x.open)) {
      b.flat().forEach((x) => {
        if (x.mine) x.open = true;
      });
      setBoard(b);
      setStatus("lost");
      sfx.boom();
      return;
    }
    setBoard(b);
    if (status !== "ready") sfx.click();
    finishCheck(b);
  };

  const onCellClick = (r: number, c: number) => {
    if (didLong.current) {
      didLong.current = false;
      return;
    }
    if (flagMode && !board[r][c].open) toggleFlag(r, c);
    else openCell(r, c);
  };

  const face =
    status === "won" ? (
      <PartyPopper size={20} />
    ) : status === "lost" ? (
      <Frown size={20} />
    ) : (
      <Smile size={20} />
    );
  const maxW = cols * 36;

  return (
    <div className="flex h-full flex-col items-center gap-3 overflow-auto bg-surface p-4">
      <div
        className="flex w-full items-center justify-between gap-2"
        style={{ maxWidth: maxW }}
      >
        <select
          value={level}
          onChange={(e) => reset(e.target.value as Level)}
          className="rounded-lg border border-line bg-surface-2 px-2 py-1.5 text-[13px] text-fg outline-none focus:border-accent"
        >
          {Object.keys(LEVELS).map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <div className="flex gap-1.5">
          <button
            onClick={() => setFlagMode(!flagMode)}
            title="Flag mode (or right-click / long-press)"
            className={cn(
              "flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] transition-colors",
              flagMode
                ? "bg-accent text-accent-fg"
                : "bg-surface-2 text-fg hover:bg-surface-3",
            )}
          >
            <Flag size={14} /> Flag
          </button>
        </div>
      </div>

      <div
        className="flex w-full items-center justify-between rounded-xl bg-surface-2 px-4 py-2"
        style={{ maxWidth: maxW }}
      >
        <div className="flex items-center gap-2 font-mono text-xl tabular-nums text-red-400">
          <Bomb size={16} />
          {String(Math.max(-99, mines - flags)).padStart(3, "0")}
        </div>
        <button
          onClick={() => reset()}
          className="grid size-10 place-items-center rounded-full bg-amber-400 text-amber-950 shadow transition-transform hover:scale-105 active:scale-90"
          title="New game"
        >
          {face}
        </button>
        <div className="flex items-center gap-2 font-mono text-xl tabular-nums text-amber-400">
          <Timer size={16} />
          {String(time).padStart(3, "0")}
        </div>
      </div>

      <div
        className="grid w-full gap-[3px] rounded-xl bg-surface-3 p-2"
        style={{
          maxWidth: maxW,
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        }}
      >
        {board.map((row, r) =>
          row.map((cell, c) => {
            const showMine = cell.mine && cell.open;
            return (
              <button
                key={`${r}-${c}`}
                onClick={() => onCellClick(r, c)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  toggleFlag(r, c);
                }}
                onPointerDown={(e) => {
                  if (e.pointerType === "touch") {
                    didLong.current = false;
                    longPress.current = window.setTimeout(() => {
                      didLong.current = true;
                      toggleFlag(r, c);
                    }, 380);
                  }
                }}
                onPointerUp={() => window.clearTimeout(longPress.current)}
                onPointerLeave={() => window.clearTimeout(longPress.current)}
                className={cn(
                  "grid aspect-square place-items-center rounded-[5px] text-[15px] font-bold transition-colors",
                  cell.open
                    ? showMine
                      ? "bg-red-500/80 text-white"
                      : "bg-surface"
                    : "bg-gradient-to-b from-accent/70 to-accent/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-110 active:scale-95",
                )}
              >
                {cell.open ? (
                  showMine ? (
                    <Bomb size={15} />
                  ) : cell.n > 0 ? (
                    <span className={NUM_COLOR[cell.n]}>{cell.n}</span>
                  ) : null
                ) : cell.flag ? (
                  <Flag size={14} className="text-white" fill="white" />
                ) : null}
              </button>
            );
          }),
        )}
      </div>

      <div className="text-center text-xs text-muted">
        {status === "won"
          ? `You won in ${time}s!`
          : status === "lost"
            ? "Boom! Click the face to try again."
            : "Click to reveal · right-click or long-press to flag · click a number to chord"}
      </div>
    </div>
  );
}
