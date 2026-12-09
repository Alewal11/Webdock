import { useEffect, useRef, useState } from "react";
import {
  Activity,
  BatteryCharging,
  Cpu,
  HardDrive,
  MemoryStick,
  Search,
  Wifi,
  X,
} from "lucide-react";
import { ask, forceClose, useOS, type AppProps } from "../os/store";
import { AppIcon } from "../os/icons";
import { APP_META } from "../os/appMeta";
import { formatSize, STORAGE_LIMIT, totalSize, useFS } from "../os/fs";
import { useBattery } from "../components/Taskbar";
const ESTIMATES: Record<string, number> = {
  browser: 85,
  paint: 45,
  terminal: 5,
  files: 7,
  notepad: 4,
  artcraft: 6,
  welcome: 4,
  music: 12,
  webapp: 120,
};
function Graph({
  values,
  color,
  max,
}: {
  values: number[];
  color: string;
  max: number;
}) {
  const points = values
    .map((v, i) => `${(i * 300) / 59},${80 - Math.min(1, v / max) * 70}`)
    .join(" ");
  return (
    <svg
      viewBox="0 0 300 80"
      preserveAspectRatio="none"
      className="mt-3 h-20 w-full rounded-lg border border-line bg-surface-2/40"
    >
      {[20, 40, 60].map((y) => (
        <line key={y} x1="0" x2="300" y1={y} y2={y} stroke="var(--line)" />
      ))}
      <polygon points={`0,80 ${points} 300,80`} fill={color} opacity=".1" />
      <polyline
        points={points}
        stroke={color}
        strokeWidth="1.5"
        fill="none"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
export default function TaskManager(_: AppProps) {
  const windows = useOS((s) => s.windows);
  useFS();
  const battery = useBattery();
  const [tab, setTab] = useState("processes");
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [heap, setHeap] = useState<number[]>(Array(60).fill(0));
  const [delay, setDelay] = useState<number[]>(Array(60).fill(0));
  const frames = useRef<number[]>([]);
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    let raf = 0,
      previous = performance.now();
    const frame = (now: number) => {
      frames.current.push(Math.min(1000, Math.max(0, now - previous - 16.67)));
      previous = now;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const timer = setInterval(() => {
      const samples = frames.current;
      frames.current = [];
      const avg = samples.length
        ? samples.reduce((a, b) => a + b, 0) / samples.length
        : 0;
      setDelay((d) => [...d.slice(1), avg]);
      const memory = (performance as any).memory;
      setHeap((d) => [
        ...d.slice(1),
        memory ? memory.usedJSHeapSize / 1048576 : 0,
      ]);
      setOnline(navigator.onLine);
    }, 1000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(timer);
    };
  }, []);
  const network = (navigator as any).connection;
  const currentHeap = heap[59];
  const visible = windows.filter((w) =>
    `${w.title} ${w.appId} ${w.pid}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-1 border-b border-line bg-surface-2 p-2">
        {["processes", "performance"].map((t) => (
          <button
            key={t}
            className={`rounded-md px-4 py-2 text-[11px] capitalize ${tab === t ? "bg-accent/10 font-medium text-accent" : "text-muted hover:bg-surface-3"}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
        <div className="flex-1" />
        <button
          className="flex items-center gap-1.5 rounded-md bg-red-500/10 px-3 py-2 text-[10px] text-red-500 disabled:opacity-30"
          disabled={!selected || !windows.some((w) => w.id === selected)}
          onClick={async () => {
            const w = windows.find((w) => w.id === selected);
            if (
              w &&
              (await ask.confirm(
                `Force quit ${APP_META[w.appId].name}?`,
                "Any unsaved work in this window will be lost.",
                "Force Quit",
                true,
              ))
            )
              forceClose(w.id);
          }}
        >
          <X size={12} /> Force Quit
        </button>
      </div>
      {tab === "processes" ? (
        <>
          <div className="flex shrink-0 items-center gap-2 px-5 py-3">
            <Search size={13} className="text-muted" />
            <input
              placeholder="Find a process..."
              aria-label="Find a process"
              className="min-w-0 flex-1 bg-transparent text-[11px] outline-none"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <span className="text-[9px] text-muted">
              {windows.length} app windows
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-[11px]">
              <thead className="sticky top-0 bg-surface text-[9px] uppercase tracking-wide text-muted">
                <tr className="border-y border-line">
                  <th className="px-5 py-3 text-left font-medium">
                    Process name
                  </th>
                  <th className="px-3 py-3 text-right font-medium">PID</th>
                  <th className="px-3 py-3 text-right font-medium">State</th>
                  <th className="px-5 py-3 text-right font-medium">
                    Est. memory
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((w) => (
                  <tr
                    key={w.id}
                    onClick={() => setSelected(w.id)}
                    className={`border-b border-line ${selected === w.id ? "bg-accent/10" : "hover:bg-surface-2"}`}
                  >
                    <td className="max-w-64 px-5 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <AppIcon appId={w.appId} size={24} />
                        <div className="min-w-0">
                          <div className="truncate font-medium">
                            {w.props.title || APP_META[w.appId].name}
                          </div>
                          <div className="mt-0.5 truncate text-[9px] text-muted">
                            {w.title}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 text-right tabular-nums text-muted">
                      {w.pid}
                    </td>
                    <td className="px-3 text-right text-[9px] text-muted">
                      {w.minimized ? "Minimized" : "Running"}
                    </td>
                    <td className="px-5 text-right tabular-nums text-muted">
                      ~{ESTIMATES[w.appId] || 8} MB
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="shrink-0 border-t border-line bg-surface-2 px-5 py-3 text-[9px] leading-5 text-muted">
            Per-window memory is a rough budget, not a browser measurement.
            Browsers do not expose per-process CPU or memory. Use Performance
            for available real telemetry.
          </div>
        </>
      ) : (
        <div className="min-h-0 flex-1 space-y-6 overflow-auto p-5">
          <div>
            <div className="flex justify-between">
              <span className="flex items-center gap-2 text-[12px] font-medium">
                <Activity size={15} className="text-accent" /> Main-thread frame
                delay
              </span>
              <span className="text-[10px] text-muted">
                {delay[59].toFixed(1)} ms
              </span>
            </div>
            <Graph
              values={delay}
              color="#8c75c6"
              max={Math.max(30, ...delay)}
            />
            <p className="mt-2 text-[9px] text-muted">
              Measured from animation-frame timing. This is not CPU utilization.
            </p>
          </div>
          <div>
            <div className="flex justify-between">
              <span className="flex items-center gap-2 text-[12px] font-medium">
                <MemoryStick size={15} className="text-sky-500" /> Browser JS
                heap
              </span>
              <span className="text-[10px] text-muted">
                {currentHeap
                  ? `${currentHeap.toFixed(1)} MB`
                  : "Not exposed by this browser"}
              </span>
            </div>
            <Graph
              values={heap}
              color="#659fc0"
              max={Math.max(80, ...heap) * 1.2}
            />
          </div>
          <div className="grid grid-cols-2 gap-4 text-[11px]">
            {[
              [
                Cpu,
                "CPU cores",
                String(navigator.hardwareConcurrency || "Not available"),
              ],
              [
                Wifi,
                "Network",
                online
                  ? `${network?.effectiveType || "Online"}${network?.downlink ? ` · ${network.downlink} Mbps` : ""}`
                  : "Offline",
              ],
              [
                BatteryCharging,
                "Battery",
                battery
                  ? `${Math.round(battery.level * 100)}%${battery.charging ? " · Charging" : ""}`
                  : "Not exposed",
              ],
              [
                HardDrive,
                "Virtual drive",
                `${formatSize(totalSize())} / ~${formatSize(STORAGE_LIMIT)}`,
              ],
            ].map(([Icon, label, value]) => {
              const I = Icon as typeof Cpu;
              return (
                <div
                  key={String(label)}
                  className="rounded-lg border border-line p-3"
                >
                  <div className="mb-2 flex items-center gap-2 text-[10px] text-muted">
                    <I size={13} />
                    {String(label)}
                  </div>
                  <span className="text-[12px]">{String(value)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
