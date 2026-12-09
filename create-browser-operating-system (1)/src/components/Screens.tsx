import { useEffect, useState } from "react";
import { Power, RotateCcw, ArrowRight } from "lucide-react";
import Wallpaper from "./Wallpaper";
import { Logo } from "../os/icons";
import {
  finishBoot,
  powerAction,
  powerOn,
  signIn,
  showMenu,
  useOS,
  useSettings,
} from "../os/store";
import { formatTime, useNow } from "./Taskbar";
import { sfx } from "../os/sound";

const BOOT_MSGS = [
  "Mounting virtual file system",
  "Starting window manager",
  "Loading user profile",
  "Preparing desktop",
];

export function BootScreen() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = window.setTimeout(finishBoot, 2900);
    const m = window.setInterval(
      () => setI((x) => Math.min(x + 1, BOOT_MSGS.length - 1)),
      700,
    );
    return () => {
      window.clearTimeout(t);
      window.clearInterval(m);
    };
  }, []);
  return (
    <div className="fixed inset-0 z-[12000] grid place-items-center bg-black">
      <div className="flex flex-col items-center gap-8">
        <div className="animate-float">
          <Logo size={92} />
        </div>
        <div className="text-2xl font-light tracking-[0.35em] text-white/90">
          WEB DOCK
        </div>
        <div className="h-1 w-56 overflow-hidden rounded-full bg-white/15">
          <div className="animate-boot h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-700" />
        </div>
      </div>
      <div className="absolute bottom-10 text-xs tracking-wide text-white/40">
        {BOOT_MSGS[i]}…
      </div>
    </div>
  );
}

export function LockScreen() {
  const now = useNow();
  const { clock24, userName } = useSettings();
  const [stage, setStage] = useState<"clock" | "login">("clock");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (stage === "clock") setStage("login");
      else if (e.key === "Enter") {
        sfx.startup();
        signIn();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage]);

  const power = (e: React.MouseEvent) => {
    e.stopPropagation();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    showMenu(r.left - 90, r.top - 2 * 34 - 22, [
      {
        label: "Restart",
        icon: <RotateCcw size={14} />,
        onClick: () => powerAction("restart"),
      },
      {
        label: "Shut down",
        icon: <Power size={14} />,
        danger: true,
        onClick: () => powerAction("shutdown"),
      },
    ]);
  };

  return (
    <div
      className="animate-fade fixed inset-0 z-[9900] select-none overflow-hidden text-white"
      onClick={() => stage === "clock" && setStage("login")}
    >
      <Wallpaper
        className={
          stage === "login"
            ? "scale-110 blur-2xl transition-all duration-700"
            : "transition-all duration-700"
        }
      />
      <div className="absolute inset-0 bg-black/20" />

      {stage === "clock" ? (
        <div className="animate-rise absolute inset-x-0 top-[14%] flex flex-col items-center text-center">
          <div className="text-[clamp(64px,14vw,140px)] font-extralight leading-none tracking-tight tabular-nums [text-shadow:0_4px_30px_rgba(0,0,0,0.35)]">
            {formatTime(now, clock24).replace(/\s?(AM|PM)/i, "")}
          </div>
          <div className="mt-3 text-lg font-light [text-shadow:0_2px_12px_rgba(0,0,0,0.4)]">
            {now.toLocaleDateString([], {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </div>
          <div className="absolute top-[calc(100vh*0.6)] animate-pulse text-sm text-white/80">
            Click or press any key to continue
          </div>
        </div>
      ) : (
        <div className="animate-rise absolute inset-0 grid place-items-center">
          <div className="flex flex-col items-center gap-4">
            <div className="grid size-28 place-items-center rounded-full bg-gradient-to-br from-teal-500 to-emerald-900 text-5xl font-light shadow-2xl ring-4 ring-white/20">
              {userName.charAt(0).toUpperCase()}
            </div>
            <div className="text-2xl font-medium">{userName}</div>
            <button
              autoFocus
              onClick={(e) => {
                e.stopPropagation();
                sfx.startup();
                signIn();
              }}
              className="mt-2 flex items-center gap-2 rounded-full bg-white/20 px-6 py-2.5 text-sm font-medium backdrop-blur-md transition-all hover:bg-white/30 active:scale-95"
            >
              Sign in <ArrowRight size={16} />
            </button>
            <div className="text-xs text-white/60">No password required</div>
          </div>
        </div>
      )}

      <div className="absolute bottom-6 right-6">
        <button
          onClick={power}
          title="Power"
          className="grid size-11 place-items-center rounded-full bg-white/15 backdrop-blur-md transition-colors hover:bg-white/25"
        >
          <Power size={18} />
        </button>
      </div>
      <div className="absolute bottom-7 left-7 text-xs text-white/60">
        Web Dock 2.0
      </div>
    </div>
  );
}

export function PowerOffScreen() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) =>
      (e.key === "Enter" || e.key === " ") && powerOn();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="fixed inset-0 z-[12000] grid place-items-center bg-black">
      <button
        onClick={powerOn}
        className="group flex flex-col items-center gap-4"
        aria-label="Power on"
      >
        <div className="grid size-20 place-items-center rounded-full border border-white/20 text-white/60 transition-all group-hover:border-sky-400 group-hover:text-sky-400 group-hover:shadow-[0_0_40px_rgba(56,189,248,0.4)]">
          <Power size={32} />
        </div>
        <div className="text-sm tracking-wide text-white/40 transition-colors group-hover:text-white/70">
          Press to power on
        </div>
      </button>
    </div>
  );
}

export function ShutdownScreen() {
  const restarting = useOS((s) => s.restarting);
  return (
    <div className="animate-fade fixed inset-0 z-[12000] grid place-items-center bg-black">
      <div className="flex flex-col items-center gap-6">
        <div className="size-9 animate-spin rounded-full border-2 border-white/20 border-t-white" />
        <div className="text-sm tracking-wide text-white/70">
          {restarting ? "Restarting…" : "Shutting down…"}
        </div>
      </div>
    </div>
  );
}
