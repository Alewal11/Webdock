import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Pause,
  Play,
  RotateCcw,
  Trophy,
} from "lucide-react";
import { os, type AppProps } from "../os/store";
import { sfx } from "../os/sound";

const N = 20;
const CELL = 20;
type Dir = { x: number; y: number };
type Status = "ready" | "playing" | "paused" | "over";

const HI_KEY = "webdock.snake.hi";

function newGame() {
  const mid = Math.floor(N / 2);
  return {
    snake: [
      { x: mid, y: mid },
      { x: mid - 1, y: mid },
      { x: mid - 2, y: mid },
    ],
    dir: { x: 1, y: 0 } as Dir,
    queue: [] as Dir[],
    food: { x: mid + 4, y: mid },
    score: 0,
  };
}

function placeFood(snake: { x: number; y: number }[]) {
  for (let i = 0; i < 500; i++) {
    const f = {
      x: Math.floor(Math.random() * N),
      y: Math.floor(Math.random() * N),
    };
    if (!snake.some((s) => s.x === f.x && s.y === f.y)) return f;
  }
  return { x: 0, y: 0 };
}

export default function Snake({ winId }: AppProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef(newGame());
  const statusRef = useRef<Status>("ready");
  const timer = useRef<number | undefined>(undefined);
  const [status, setStatus] = useState<Status>("ready");
  const [score, setScore] = useState(0);
  const [hi, setHi] = useState(() => Number(localStorage.getItem(HI_KEY) || 0));

  const setSt = (s: Status) => {
    statusRef.current = s;
    setStatus(s);
  };

  const draw = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const g = c.getContext("2d")!;
    const st = game.current;
    // board
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        g.fillStyle = (x + y) % 2 ? "#14532d" : "#166534";
        g.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }
    // food
    const fx = st.food.x * CELL + CELL / 2;
    const fy = st.food.y * CELL + CELL / 2;
    const grad = g.createRadialGradient(fx, fy, 1, fx, fy, CELL / 2);
    grad.addColorStop(0, "#fca5a5");
    grad.addColorStop(1, "#dc2626");
    g.shadowColor = "#ef4444";
    g.shadowBlur = 10;
    g.fillStyle = grad;
    g.beginPath();
    g.arc(fx, fy, CELL * 0.36, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    // snake
    st.snake.forEach((s, i) => {
      const t = 1 - i / (st.snake.length + 4);
      g.fillStyle =
        i === 0 ? "#bef264" : `hsl(${95 + (1 - t) * 20} 70% ${35 + t * 25}%)`;
      g.beginPath();
      g.roundRect(
        s.x * CELL + 1,
        s.y * CELL + 1,
        CELL - 2,
        CELL - 2,
        i === 0 ? 7 : 5,
      );
      g.fill();
    });
    // eyes
    const h = st.snake[0];
    g.fillStyle = "#052e16";
    const ex =
      st.dir.y !== 0 ? [5, 15] : [st.dir.x > 0 ? 14 : 6, st.dir.x > 0 ? 14 : 6];
    const ey =
      st.dir.x !== 0 ? [5, 15] : [st.dir.y > 0 ? 14 : 6, st.dir.y > 0 ? 14 : 6];
    for (let i = 0; i < 2; i++) {
      g.beginPath();
      g.arc(h.x * CELL + ex[i], h.y * CELL + ey[i], 2, 0, Math.PI * 2);
      g.fill();
    }
  }, []);

  const stop = () => window.clearTimeout(timer.current);

  const tick = useCallback(() => {
    const st = game.current;
    const d = st.queue.shift() ?? st.dir;
    st.dir = d;
    const head = { x: st.snake[0].x + d.x, y: st.snake[0].y + d.y };
    const hitWall = head.x < 0 || head.y < 0 || head.x >= N || head.y >= N;
    const willEat = head.x === st.food.x && head.y === st.food.y;
    const body = willEat ? st.snake : st.snake.slice(0, -1);
    if (hitWall || body.some((s) => s.x === head.x && s.y === head.y)) {
      setSt("over");
      sfx.over();
      const best = Math.max(
        st.score,
        Number(localStorage.getItem(HI_KEY) || 0),
      );
      localStorage.setItem(HI_KEY, String(best));
      setHi(best);
      draw();
      return;
    }
    st.snake.unshift(head);
    if (willEat) {
      st.score += 10;
      st.food = placeFood(st.snake);
      setScore(st.score);
      sfx.eat();
    } else st.snake.pop();
    draw();
    const speed = Math.max(55, 135 - Math.floor(st.score / 40) * 8);
    timer.current = window.setTimeout(tick, speed);
  }, [draw]);

  const start = useCallback(() => {
    stop();
    game.current = newGame();
    setScore(0);
    setSt("playing");
    draw();
    timer.current = window.setTimeout(tick, 130);
  }, [draw, tick]);

  const togglePause = useCallback(() => {
    if (statusRef.current === "playing") {
      stop();
      setSt("paused");
    } else if (statusRef.current === "paused") {
      setSt("playing");
      timer.current = window.setTimeout(tick, 100);
    }
  }, [tick]);

  const turn = useCallback(
    (d: Dir) => {
      const st = game.current;
      if (statusRef.current === "ready" || statusRef.current === "over") return;
      const last = st.queue.length ? st.queue[st.queue.length - 1] : st.dir;
      if (d.x === -last.x && d.y === -last.y) return;
      if (d.x === last.x && d.y === last.y) return;
      if (st.queue.length < 3) st.queue.push(d);
      if (statusRef.current === "paused") togglePause();
    },
    [togglePause],
  );

  useEffect(() => {
    draw();
    const onKey = (e: KeyboardEvent) => {
      if (os.get().activeId !== winId) return;
      const map: Record<string, Dir> = {
        ArrowUp: { x: 0, y: -1 },
        w: { x: 0, y: -1 },
        W: { x: 0, y: -1 },
        ArrowDown: { x: 0, y: 1 },
        s: { x: 0, y: 1 },
        S: { x: 0, y: 1 },
        ArrowLeft: { x: -1, y: 0 },
        a: { x: -1, y: 0 },
        A: { x: -1, y: 0 },
        ArrowRight: { x: 1, y: 0 },
        d: { x: 1, y: 0 },
        D: { x: 1, y: 0 },
      };
      if (map[e.key]) {
        e.preventDefault();
        if (statusRef.current === "ready" || statusRef.current === "over") {
          start();
          if (!(map[e.key].x === -1)) turn(map[e.key]);
        } else turn(map[e.key]);
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (statusRef.current === "ready" || statusRef.current === "over")
          start();
        else togglePause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      stop();
    };
  }, [winId, draw, start, turn, togglePause]);

  // swipe support
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    touch.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const t = touch.current;
    touch.current = null;
    if (!t) return;
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (statusRef.current === "ready" || statusRef.current === "over") start();
    turn(
      Math.abs(dx) > Math.abs(dy)
        ? { x: Math.sign(dx), y: 0 }
        : { x: 0, y: Math.sign(dy) },
    );
  };

  const pad =
    "grid size-11 place-items-center rounded-xl bg-white/10 text-white transition-all hover:bg-white/20 active:scale-90";

  return (
    <div className="flex h-full flex-col items-center gap-3 overflow-y-auto bg-gradient-to-b from-emerald-950 to-slate-950 p-4 text-white">
      <div className="flex w-full max-w-[400px] shrink-0 items-center justify-between">
        <div className="flex gap-5">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-emerald-300/70">
              Score
            </div>
            <div className="text-2xl font-semibold tabular-nums">{score}</div>
          </div>
          <div>
            <div className="flex items-center gap-1 text-[10px] uppercase tracking-widest text-amber-300/70">
              <Trophy size={10} /> Best
            </div>
            <div className="text-2xl font-semibold tabular-nums text-amber-300">
              {hi}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            className="grid size-9 place-items-center rounded-lg bg-white/10 hover:bg-white/20"
            onClick={() =>
              status === "ready" || status === "over" ? start() : togglePause()
            }
            title="Start / pause (Space)"
          >
            {status === "playing" ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button
            className="grid size-9 place-items-center rounded-lg bg-white/10 hover:bg-white/20"
            onClick={start}
            title="Restart"
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>

      <div
        className="relative w-full max-w-[400px] shrink-0 touch-none overflow-hidden rounded-xl shadow-2xl ring-2 ring-emerald-400/30"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        <canvas
          ref={canvas}
          width={N * CELL}
          height={N * CELL}
          className="block aspect-square w-full"
        />
        {status !== "playing" && (
          <div className="absolute inset-0 grid place-items-center bg-black/55 backdrop-blur-[2px]">
            <div className="text-center">
              <div className="text-3xl font-bold">
                {status === "over"
                  ? "Game over"
                  : status === "paused"
                    ? "Paused"
                    : "Snake"}
              </div>
              {status === "over" && (
                <div className="mt-1 text-sm text-white/70">
                  You scored {score}
                </div>
              )}
              <button
                onClick={() => (status === "paused" ? togglePause() : start())}
                className="mt-4 rounded-full bg-emerald-500 px-6 py-2 text-sm font-semibold text-emerald-950 shadow-lg transition-all hover:bg-emerald-400 active:scale-95"
              >
                {status === "paused"
                  ? "Resume"
                  : status === "over"
                    ? "Play again"
                    : "Start game"}
              </button>
              <div className="mt-3 text-xs text-white/50">
                Arrow keys / WASD · Space to pause · swipe on touch
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="grid shrink-0 grid-cols-3 gap-1.5">
        <div />
        <button className={pad} onClick={() => turn({ x: 0, y: -1 })}>
          <ArrowUp size={18} />
        </button>
        <div />
        <button className={pad} onClick={() => turn({ x: -1, y: 0 })}>
          <ArrowLeft size={18} />
        </button>
        <button className={pad} onClick={() => turn({ x: 0, y: 1 })}>
          <ArrowDown size={18} />
        </button>
        <button className={pad} onClick={() => turn({ x: 1, y: 0 })}>
          <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}
