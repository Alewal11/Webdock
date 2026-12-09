import { useEffect, useRef, useState } from "react";
import {
  Check,
  GripHorizontal,
  Pause,
  Play,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import { usePersistent } from "../os/persist";
import { notify, useSettings } from "../os/store";
import { useNow } from "./Taskbar";
import { totalSize, STORAGE_LIMIT } from "../os/fs";
export type WidgetType =
  "clock" | "analog" | "note" | "todo" | "pomodoro" | "resources";
interface Widget {
  id: string;
  type: WidgetType;
  x: number;
  y: number;
}
const defaultWidgets = (): Widget[] =>
  innerWidth < 900
    ? []
    : [
        { id: "clock-default", type: "clock", x: innerWidth - 267, y: 78 },
        { id: "note-default", type: "note", x: innerWidth - 267, y: 271 },
      ];
export function useWidgets() {
  return usePersistent<Widget[]>("widgets", defaultWidgets());
}
export default function Widgets() {
  const [widgets, setWidgets] = useWidgets();
  useEffect(() => {
    const add = (e: Event) => {
      const type = (e as CustomEvent<WidgetType>).detail;
      setWidgets((w) => [
        ...w,
        {
          id: `w-${Date.now()}`,
          type,
          x: Math.max(15, innerWidth - 280 - Math.random() * 140),
          y: 75 + Math.random() * 90,
        },
      ]);
    };
    window.addEventListener("webdock:add-widget", add);
    return () => window.removeEventListener("webdock:add-widget", add);
  }, []);
  return (
    <>
      {widgets.map((w) => (
        <WidgetFrame
          key={w.id}
          widget={w}
          onRemove={() => setWidgets((ws) => ws.filter((v) => v.id !== w.id))}
          onMove={(x, y) =>
            setWidgets((ws) =>
              ws.map((v) => (v.id === w.id ? { ...v, x, y } : v)),
            )
          }
        />
      ))}
    </>
  );
}
function WidgetFrame({
  widget: w,
  onRemove,
  onMove,
}: {
  widget: Widget;
  onRemove: () => void;
  onMove: (x: number, y: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const now = useNow();
  const { clock24 } = useSettings();
  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const r = ref.current!.getBoundingClientRect();
    const sx = e.clientX,
      sy = e.clientY;
    let x = r.x,
      y = r.y;
    const move = (ev: PointerEvent) => {
      x = Math.max(5, Math.min(innerWidth - 190, r.x + ev.clientX - sx));
      y = Math.max(38, Math.min(innerHeight - 110, r.y + ev.clientY - sy));
      ref.current!.style.left = `${x}px`;
      ref.current!.style.top = `${y}px`;
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      onMove(x, y);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };
  return (
    <div
      ref={ref}
      className="desktop-widget animate-rise"
      style={{ left: Math.min(w.x, innerWidth - 210), top: w.y }}
    >
      <div className="widget-handle" onPointerDown={drag}>
        <span className="flex items-center gap-1.5">
          <GripHorizontal size={11} className="opacity-50" />
          {
            {
              clock: "LOCAL TIME",
              analog: "CLOCK",
              note: "A LITTLE NOTE",
              todo: "TODAY'S FOCUS",
              pomodoro: "FOCUS TIMER",
              resources: "YOUR SYSTEM",
            }[w.type]
          }
        </span>
        <button onClick={onRemove} aria-label="Remove widget">
          <X size={12} />
        </button>
      </div>
      {w.type === "clock" ? (
        <div className="px-5 pb-5 pt-4">
          <div className="text-[46px] font-light leading-none tracking-[-2px] tabular-nums">
            {now
              .toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
                hour12: !clock24,
              })
              .replace(/\s?[AP]M/, "")}
            <span className="ml-1 text-[11px] font-normal tracking-normal opacity-65">
              {clock24 ? "" : now.getHours() >= 12 ? "PM" : "AM"}
            </span>
          </div>
          <div className="mt-3 text-[11px] text-white/75">
            {now.toLocaleDateString([], {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </div>
          <div className="mt-3 border-t border-white/15 pt-2 text-[9px] text-white/55">
            A fresh moment to make something.
          </div>
        </div>
      ) : w.type === "analog" ? (
        <Analog now={now} />
      ) : w.type === "note" ? (
        <Note id={w.id} />
      ) : w.type === "todo" ? (
        <Todo id={w.id} />
      ) : w.type === "pomodoro" ? (
        <Pomodoro id={w.id} />
      ) : (
        <Resources />
      )}
    </div>
  );
}
function Note({ id }: { id: string }) {
  const [value, set] = usePersistent(
    `widget.${id}`,
    "Make a little room for your next big idea.\n\nThis space is yours.",
  );
  return (
    <div className="p-4">
      <textarea
        aria-label="Sticky note"
        value={value}
        onChange={(e) => set(e.target.value)}
        className="h-[108px] w-full resize-none bg-transparent text-[13px] leading-[1.75] text-white/90 outline-none placeholder:text-white/50"
        placeholder="What's on your mind?"
      />
      <div className="text-[9px] text-white/45">
        Click to edit. Automatically saved.
      </div>
    </div>
  );
}
function Todo({ id }: { id: string }) {
  const [items, set] = usePersistent(`widget.${id}`, [
    { text: "Make something new", done: false },
    { text: "Take a little break", done: false },
  ]);
  const [text, input] = useState("");
  return (
    <div className="p-4">
      {items.map((v, i) => (
        <button
          key={i}
          className="mb-3 flex items-center gap-2 text-left text-[11px]"
          onClick={() =>
            set((a) => a.map((v, j) => (i === j ? { ...v, done: !v.done } : v)))
          }
        >
          <span
            className={`grid size-4 place-items-center rounded border border-white/40 ${v.done ? "bg-white/25" : ""}`}
          >
            {v.done && <Check size={11} />}
          </span>
          <span className={v.done ? "line-through opacity-40" : ""}>
            {v.text}
          </span>
        </button>
      ))}
      <form
        className="flex gap-1 border-t border-white/20 pt-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) {
            set((a) => [...a, { text: text.trim(), done: false }]);
            input("");
          }
        }}
      >
        <input
          value={text}
          onChange={(e) => input(e.target.value)}
          placeholder="Add a task..."
          className="min-w-0 flex-1 bg-transparent text-[11px] text-white outline-none placeholder:text-white/50"
        />
        <button aria-label="Add task">
          <Plus size={14} />
        </button>
      </form>
    </div>
  );
}
function Analog({ now }: { now: Date }) {
  return (
    <div className="grid place-items-center py-4">
      <svg width="140" height="140" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="47" fill="#fff1" stroke="#fff3" />
        {Array.from({ length: 12 }, (_, i) => (
          <line
            key={i}
            x1="50"
            x2="50"
            y1="9"
            y2="14"
            stroke="#fffb"
            transform={`rotate(${i * 30} 50 50)`}
          />
        ))}
        {[
          [(now.getHours() % 12) * 30 + now.getMinutes() / 2, 27, 3],
          [now.getMinutes() * 6, 36, 2],
          [now.getSeconds() * 6, 39, 1],
        ].map(([deg, len, width], i) => (
          <line
            key={i}
            x1="50"
            y1="50"
            x2="50"
            y2={50 - len}
            stroke={i === 2 ? "#edbea4" : "white"}
            strokeWidth={width}
            strokeLinecap="round"
            transform={`rotate(${deg} 50 50)`}
          />
        ))}
        <circle cx="50" cy="50" r="2" fill="white" />
      </svg>
    </div>
  );
}
function Pomodoro({ id }: { id: string }) {
  const [end, setEnd] = usePersistent<number | null>(`widget.${id}.end`, null);
  const [remaining, setRemaining] = usePersistent(`widget.${id}.left`, 25 * 60);
  const [time, setTime] = useState(remaining);
  useEffect(() => {
    if (!end) {
      setTime(remaining);
      return;
    }
    const tick = () => {
      const n = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setTime(n);
      if (!n) {
        setEnd(null);
        setRemaining(25 * 60);
        notify("Time for a break", "Your 25-minute focus session is complete.");
      }
    };
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [end, remaining]);
  return (
    <div className="p-4 text-center">
      <div className="text-[42px] font-light tabular-nums">
        {Math.floor(time / 60)
          .toString()
          .padStart(2, "0")}
        :{(time % 60).toString().padStart(2, "0")}
      </div>
      <div className="my-2 text-[10px] text-white/60">One thing at a time.</div>
      <div className="flex justify-center gap-2">
        <button
          className="rounded-full bg-white/20 p-2"
          onClick={() => {
            if (end) {
              setRemaining(time);
              setEnd(null);
            } else setEnd(Date.now() + time * 1000);
          }}
        >
          {end ? <Pause size={14} /> : <Play size={14} />}
        </button>
        <button
          className="rounded-full bg-white/10 p-2"
          onClick={() => {
            setRemaining(25 * 60);
            setEnd(null);
          }}
        >
          <RotateCcw size={14} />
        </button>
      </div>
    </div>
  );
}
function Resources() {
  const now = useNow(2000);
  void now;
  const memory = (performance as any).memory;
  const mb = memory
    ? `${(memory.usedJSHeapSize / 1048576).toFixed(0)} MB`
    : "Not exposed";
  return (
    <div className="space-y-3 p-4 text-[11px]">
      {[
        ["CPU cores", navigator.hardwareConcurrency || "Not exposed"],
        ["JS heap", mb],
        ["Virtual disk", `${Math.round(totalSize() / 1024)} KB`],
      ].map(([key, val]) => (
        <div key={key} className="flex justify-between">
          <span className="opacity-65">{key}</span>
          <span>{val}</span>
        </div>
      ))}
      <div className="h-1 overflow-hidden rounded bg-white/15">
        <div
          className="h-full bg-white/70"
          style={{
            width: `${Math.max(2, (totalSize() / STORAGE_LIMIT) * 100)}%`,
          }}
        />
      </div>
    </div>
  );
}
