import { useEffect, useRef, useState } from "react";
import {
  Flag,
  Globe2,
  Pause,
  Play,
  RotateCcw,
  Timer as TimerIcon,
  Watch,
} from "lucide-react";
import { notify, useSettings, type AppProps } from "../os/store";
import { sfx } from "../os/sound";
import { useNow } from "../components/Taskbar";
import { cn } from "../utils/cn";

const ZONES = [
  { city: "New York", tz: "America/New_York" },
  { city: "Los Angeles", tz: "America/Los_Angeles" },
  { city: "London", tz: "Europe/London" },
  { city: "Paris", tz: "Europe/Paris" },
  { city: "Dubai", tz: "Asia/Dubai" },
  { city: "Mumbai", tz: "Asia/Kolkata" },
  { city: "Tokyo", tz: "Asia/Tokyo" },
  { city: "Sydney", tz: "Australia/Sydney" },
];

function Analog({ date, size = 190 }: { date: Date; size?: number }) {
  const s = date.getSeconds() + date.getMilliseconds() / 1000;
  const m = date.getMinutes() + s / 60;
  const h = (date.getHours() % 12) + m / 60;
  const hand = (deg: number, len: number, w: number, color: string) => (
    <line
      x1="50"
      y1="50"
      x2="50"
      y2={50 - len}
      stroke={color}
      strokeWidth={w}
      strokeLinecap="round"
      transform={`rotate(${deg} 50 50)`}
    />
  );
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className="drop-shadow-xl"
    >
      <circle
        cx="50"
        cy="50"
        r="48"
        className="fill-surface-2 stroke-line"
        strokeWidth="1"
      />
      {Array.from({ length: 60 }, (_, i) => {
        const major = i % 5 === 0;
        return (
          <line
            key={i}
            x1="50"
            y1={major ? 6 : 7.5}
            x2="50"
            y2={major ? 12 : 9.5}
            className={major ? "stroke-fg" : "stroke-muted"}
            strokeWidth={major ? 1.2 : 0.5}
            transform={`rotate(${i * 6} 50 50)`}
          />
        );
      })}
      {hand(h * 30, 26, 2.6, "var(--fg)")}
      {hand(m * 6, 37, 1.7, "var(--fg)")}
      {hand(s * 6, 40, 0.8, "var(--accent)")}
      <circle cx="50" cy="50" r="2.2" fill="var(--accent)" />
    </svg>
  );
}

function World() {
  const now = useNow(250);
  const { clock24 } = useSettings();
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <div className="flex flex-col items-center gap-5 p-5">
      <Analog date={now} />
      <div className="text-center">
        <div className="text-4xl font-light tabular-nums text-fg">
          {now.toLocaleTimeString([], {
            hour12: !clock24,
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })}
        </div>
        <div className="mt-1 text-sm text-muted">
          {now.toLocaleDateString([], {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}{" "}
          · {local}
        </div>
      </div>
      <div className="w-full divide-y divide-line rounded-xl border border-line bg-surface-2/50">
        {ZONES.map((z) => {
          const t = new Date(now.toLocaleString("en-US", { timeZone: z.tz }));
          const diffH = Math.round(
            (t.getTime() - new Date(now.toLocaleString("en-US")).getTime()) /
              3600000,
          );
          const dayDiff =
            t.getDate() !== now.getDate()
              ? t > now
                ? "Tomorrow"
                : "Yesterday"
              : "Today";
          return (
            <div
              key={z.tz}
              className="flex items-center justify-between px-4 py-2.5"
            >
              <div>
                <div className="text-[13px] font-medium text-fg">{z.city}</div>
                <div className="text-xs text-muted">
                  {dayDiff}, {diffH >= 0 ? "+" : ""}
                  {diffH}h
                </div>
              </div>
              <div className="text-xl font-light tabular-nums text-fg">
                {now.toLocaleTimeString([], {
                  timeZone: z.tz,
                  hour12: !clock24,
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const fmtMs = (ms: number) => {
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const c = Math.floor((ms % 1000) / 10);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
};

function Stopwatch() {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const base = useRef(0);

  useEffect(() => {
    if (!running) return;
    const start = performance.now() - base.current;
    let raf = 0;
    const loop = () => {
      base.current = performance.now() - start;
      setElapsed(base.current);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  const reset = () => {
    setRunning(false);
    base.current = 0;
    setElapsed(0);
    setLaps([]);
  };

  return (
    <div className="flex flex-col items-center gap-6 p-6">
      <div
        className="mt-6 font-light tabular-nums text-fg"
        style={{ fontSize: 56 }}
      >
        {fmtMs(elapsed)}
      </div>
      <div className="flex gap-3">
        <button
          onClick={() => (running ? setLaps([elapsed, ...laps]) : reset())}
          disabled={!running && elapsed === 0}
          className="flex h-11 items-center gap-2 rounded-full bg-surface-3 px-5 text-[13px] text-fg hover:brightness-110 disabled:opacity-40"
        >
          {running ? <Flag size={15} /> : <RotateCcw size={15} />}{" "}
          {running ? "Lap" : "Reset"}
        </button>
        <button
          onClick={() => setRunning(!running)}
          className={cn(
            "flex h-11 w-28 items-center justify-center gap-2 rounded-full text-[13px] font-medium hover:brightness-110",
            running ? "bg-red-500 text-white" : "bg-accent text-accent-fg",
          )}
        >
          {running ? <Pause size={15} /> : <Play size={15} />}{" "}
          {running ? "Stop" : "Start"}
        </button>
      </div>
      <div className="w-full divide-y divide-line">
        {laps.map((l, i) => (
          <div
            key={i}
            className="flex justify-between px-2 py-2 text-[13px] tabular-nums"
          >
            <span className="text-muted">Lap {laps.length - i}</span>
            <span className="text-fg">{fmtMs(l - (laps[i + 1] ?? 0))}</span>
            <span className="text-muted">{fmtMs(l)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Timer() {
  const [mins, setMins] = useState(5);
  const [secs, setSecs] = useState(0);
  const [total, setTotal] = useState(0);
  const [left, setLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const endAt = useRef(0);

  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => {
      const rem = Math.max(0, endAt.current - Date.now());
      setLeft(rem);
      if (rem <= 0) {
        setRunning(false);
        setDone(true);
        sfx.alarm();
        notify("Timer finished", "Your countdown has ended.", "clock");
      }
    }, 100);
    return () => window.clearInterval(t);
  }, [running]);

  const start = () => {
    const ms = left > 0 && !done ? left : (mins * 60 + secs) * 1000;
    if (ms <= 0) return;
    if (left <= 0 || done) setTotal(ms);
    endAt.current = Date.now() + ms;
    setLeft(ms);
    setDone(false);
    setRunning(true);
  };
  const pause = () => setRunning(false);
  const reset = () => {
    setRunning(false);
    setLeft(0);
    setDone(false);
  };

  const active = running || left > 0;
  const shown = active ? left : (mins * 60 + secs) * 1000;
  const pct = active && total ? left / total : 1;
  const R = 70;
  const C = 2 * Math.PI * R;
  const mm = Math.floor(Math.ceil(shown / 1000) / 60);
  const ss = Math.ceil(shown / 1000) % 60;

  return (
    <div className="flex flex-col items-center gap-5 p-6">
      <div className="relative mt-2 grid place-items-center">
        <svg
          width="190"
          height="190"
          viewBox="0 0 160 160"
          className="-rotate-90"
        >
          <circle
            cx="80"
            cy="80"
            r={R}
            fill="none"
            className="stroke-surface-3"
            strokeWidth="8"
          />
          <circle
            cx="80"
            cy="80"
            r={R}
            fill="none"
            stroke={done ? "#ef4444" : "var(--accent)"}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - pct)}
            style={{ transition: "stroke-dashoffset .12s linear" }}
          />
        </svg>
        <div
          className={cn(
            "absolute text-4xl font-light tabular-nums",
            done ? "animate-pulse text-red-400" : "text-fg",
          )}
        >
          {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
        </div>
      </div>
      {!active && (
        <>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              max={999}
              value={mins}
              onChange={(e) => setMins(Math.max(0, +e.target.value))}
              className="w-20 rounded-lg border border-line bg-surface-2 px-3 py-2 text-center text-lg tabular-nums text-fg outline-none focus:border-accent"
            />
            <span className="text-muted">min</span>
            <input
              type="number"
              min={0}
              max={59}
              value={secs}
              onChange={(e) =>
                setSecs(Math.min(59, Math.max(0, +e.target.value)))
              }
              className="w-20 rounded-lg border border-line bg-surface-2 px-3 py-2 text-center text-lg tabular-nums text-fg outline-none focus:border-accent"
            />
            <span className="text-muted">sec</span>
          </div>
          <div className="flex gap-2">
            {[1, 5, 10, 25].map((p) => (
              <button
                key={p}
                onClick={() => {
                  setMins(p);
                  setSecs(0);
                  setDone(false);
                }}
                className="rounded-full bg-surface-3 px-3.5 py-1.5 text-xs text-fg hover:brightness-110"
              >
                {p} min
              </button>
            ))}
          </div>
        </>
      )}
      <div className="flex gap-3">
        {active && (
          <button
            onClick={reset}
            className="flex h-11 items-center gap-2 rounded-full bg-surface-3 px-5 text-[13px] text-fg hover:brightness-110"
          >
            <RotateCcw size={15} /> Cancel
          </button>
        )}
        <button
          onClick={running ? pause : start}
          className={cn(
            "flex h-11 w-28 items-center justify-center gap-2 rounded-full text-[13px] font-medium hover:brightness-110",
            running ? "bg-amber-500 text-black" : "bg-accent text-accent-fg",
          )}
        >
          {running ? <Pause size={15} /> : <Play size={15} />}{" "}
          {running ? "Pause" : left > 0 ? "Resume" : "Start"}
        </button>
      </div>
    </div>
  );
}

const TABS = [
  { id: "world", label: "World clock", icon: Globe2 },
  { id: "stopwatch", label: "Stopwatch", icon: Watch },
  { id: "timer", label: "Timer", icon: TimerIcon },
] as const;

export default function ClockApp(_: AppProps) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("world");
  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex shrink-0 gap-1 border-b border-line bg-surface-2 p-1.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-[13px] transition-colors",
              tab === t.id
                ? "bg-accent/20 font-medium text-fg"
                : "text-muted hover:bg-surface-3 hover:text-fg",
            )}
          >
            <t.icon size={14} /> {t.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === "world" && <World />}
        {tab === "stopwatch" && <Stopwatch />}
        {tab === "timer" && <Timer />}
      </div>
    </div>
  );
}
