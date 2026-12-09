import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Heart,
  ListMusic,
  Music2,
  Pause,
  Play,
  Plus,
  Repeat2,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import { ask, notify, useSettings, type AppProps } from "../os/store";
import {
  exists,
  HOME,
  readFile,
  totalSize,
  uniqueName,
  writeFile,
} from "../os/fs";
import { usePersistent } from "../os/persist";
import { useAppCommands } from "../os/appCommands";
interface Track {
  id: string;
  title: string;
  path?: string;
  demo?: boolean;
  volatileURL?: string;
}
const fmt = (n: number) =>
  !Number.isFinite(n)
    ? "0:00"
    : `${Math.floor(n / 60)}:${Math.floor(n % 60)
        .toString()
        .padStart(2, "0")}`;
function demoAudio() {
  const sr = 16000,
    seconds = 18,
    n = sr * seconds,
    array = new ArrayBuffer(44 + n * 2),
    v = new DataView(array);
  const str = (i: number, s: string) =>
    s.split("").forEach((c, j) => v.setUint8(i + j, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + n * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, n * 2, true);
  const notes = [261.63, 329.63, 392, 523.25, 440, 392, 329.63, 293.66];
  for (let i = 0; i < n; i++) {
    const t = i / sr,
      beat = t % 0.75,
      index = Math.floor(t / 0.75) % notes.length,
      envelope = Math.exp(-beat * 5) * Math.min(1, t * 2, (seconds - t) * 2);
    const pad =
      (Math.sin(2 * Math.PI * 130.81 * t) +
        Math.sin(2 * Math.PI * 164.81 * t) +
        Math.sin(2 * Math.PI * 196 * t)) *
      0.045;
    const value =
      Math.sin(2 * Math.PI * notes[index] * t) * 0.2 * envelope +
      pad * Math.min(1, t, seconds - t);
    v.setInt16(
      44 + i * 2,
      Math.max(-32768, Math.min(32767, value * 32767)),
      true,
    );
  }
  return URL.createObjectURL(new Blob([array], { type: "audio/wav" }));
}
export default function Music({ winId, props }: AppProps) {
  const s = useSettings();
  const [queue, setQueue] = usePersistent<Track[]>("music.queue", [
    { id: "daylight", title: "A little daylight", demo: true },
  ]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loop, setLoop] = useState(false);
  const [volume, setVolume] = usePersistent("music.volume", 0.7);
  const [liked, setLiked] = usePersistent<string[]>("music.likes", []);
  const audio = useRef<HTMLAudioElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const context = useRef<AudioContext | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const demo = useRef<string | null>(null);
  const localURLs = useRef<string[]>([]);
  const track = queue[index];
  const auto = useRef(false);
  useEffect(() => {
    setQueue((q) => q.filter((t) => !t.volatileURL));
  }, []);
  useEffect(() => {
    if (!props.path || !exists(props.path)) return;
    const i = queue.findIndex((t) => t.path === props.path);
    if (i >= 0) setIndex(i);
    else {
      setQueue((q) => [
        ...q,
        {
          id: props.path,
          title: props.path.split("/").pop(),
          path: props.path,
        },
      ]);
      setIndex(queue.length);
    }
  }, [props.path]);
  useEffect(() => {
    if (!track || !audio.current) return;
    let url: string | null = null;
    if (track.demo) url = demo.current || (demo.current = demoAudio());
    else if (track.path && exists(track.path)) url = readFile(track.path);
    else if (track.volatileURL?.startsWith("blob:")) url = track.volatileURL;
    if (url) {
      audio.current.src = url;
      audio.current.load();
      if (auto.current)
        audio.current
          .play()
          .then(() => setPlaying(true))
          .catch(() => setPlaying(false));
    } else {
      audio.current.removeAttribute("src");
      setPlaying(false);
    }
    setTime(0);
  }, [index, track?.id]);
  useEffect(() => {
    if (audio.current)
      audio.current.volume = s.muted ? 0 : (volume * s.volume) / 100;
  }, [s.volume, s.muted, volume]);
  useEffect(() => {
    let raf = 0;
    const render = () => {
      raf = requestAnimationFrame(render);
      const c = canvas.current;
      if (!c) return;
      const g = c.getContext("2d")!;
      g.clearRect(0, 0, c.width, c.height);
      const arr = new Uint8Array(analyser.current?.frequencyBinCount || 64);
      analyser.current?.getByteFrequencyData(arr);
      const bars = 48;
      for (let i = 0; i < bars; i++) {
        const height = 2 + ((arr[i * 2] || 0) / 255) * 40;
        g.fillStyle = `rgba(177,148,225,${0.4 + height / 70})`;
        g.fillRect(
          (i * c.width) / bars,
          (c.height - height) / 2,
          c.width / bars - 3,
          height,
        );
      }
    };
    render();
    return () => cancelAnimationFrame(raf);
  }, []);
  useEffect(
    () => () => {
      if (demo.current) URL.revokeObjectURL(demo.current);
      localURLs.current.forEach((u) => URL.revokeObjectURL(u));
      void context.current?.close();
    },
    [],
  );
  const next = (delta = 1) => {
    if (!queue.length) return;
    auto.current = playing;
    setIndex((i) => (i + delta + queue.length) % queue.length);
  };
  useAppCommands(winId, "music", (cmd) => {
    if (cmd === "toggle") void toggle();
    else if (cmd === "next") next(1);
    else if (cmd === "prev") next(-1);
    else if (cmd === "loop") setLoop((l) => !l);
    else if (cmd === "import") fileInput.current?.click();
  });
  const toggle = async () => {
    const a = audio.current;
    if (!a?.src) {
      fileInput.current?.click();
      return;
    }
    try {
      if (playing) {
        a.pause();
        setPlaying(false);
      } else {
        if (!context.current) {
          context.current = new AudioContext();
          const source = context.current.createMediaElementSource(a);
          analyser.current = context.current.createAnalyser();
          analyser.current.fftSize = 256;
          source.connect(analyser.current);
          analyser.current.connect(context.current.destination);
        }
        await context.current.resume();
        await a.play();
        setPlaying(true);
      }
    } catch (error) {
      void ask.alert("Audio playback unavailable", (error as Error).message);
    }
  };
  const importFiles = async (files: FileList | null) => {
    if (!files) return;
    const additions: Track[] = [];
    for (const f of Array.from(files)) {
      if (!/\.(mp3|wav|ogg|m4a|flac)$/i.test(f.name)) continue;
      const id = `${Date.now()}-${f.name}`;
      if (f.size < 1_500_000 && totalSize() + f.size * 1.4 < 2_300_000) {
        const data = await new Promise<string>((res, rej) => {
          const r = new FileReader();
          r.onload = () => res(String(r.result));
          r.onerror = rej;
          r.readAsDataURL(f);
        });
        const path = `${HOME}/Music/${uniqueName(`${HOME}/Music`, f.name)}`;
        writeFile(path, data);
        additions.push({ id, title: f.name.replace(/\.\w+$/, ""), path });
      } else {
        const url = URL.createObjectURL(f);
        localURLs.current.push(url);
        additions.push({
          id,
          title: f.name.replace(/\.\w+$/, ""),
          volatileURL: url,
        });
        notify(
          "Playing from your computer",
          `${f.name} is too large for localStorage. Re-import this track after reloading; smaller tracks are saved.`,
          "music",
        );
      }
    }
    if (additions.length) {
      setQueue((q) => [...q, ...additions]);
      if (!queue.length) setIndex(0);
    }
  };
  return (
    <div className="flex h-full bg-surface">
      <aside className="hidden w-48 shrink-0 border-r border-line bg-surface-2 p-5 sm:block">
        <div className="mb-6 flex items-center gap-2 text-[14px] font-semibold text-rose-500">
          <Music2 size={18} /> Music
        </div>
        <div className="mb-3 text-[9px] font-semibold tracking-[1.4px] text-muted">
          YOUR LIBRARY
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-accent/10 px-3 py-2 text-[11px] text-accent">
          <ListMusic size={14} /> All tracks{" "}
          <span className="ml-auto text-[9px]">{queue.length}</span>
        </div>
        <button
          className="mt-3 flex items-center gap-2 px-3 py-2 text-[11px] text-muted"
          onClick={() => fileInput.current?.click()}
        >
          <Plus size={14} /> Add your music
        </button>
        <p className="mt-10 text-[9px] leading-5 text-muted">
          Your music stays yours. Small audio files are saved to the virtual
          Music folder. Larger files play for this session.
        </p>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col overflow-auto">
        <div className="flex justify-end p-4">
          <button
            className="wd-secondary"
            onClick={() => fileInput.current?.click()}
          >
            <Upload size={12} /> Import audio
          </button>
        </div>
        <div className="flex flex-col items-center px-6">
          <div
            className={`relative grid size-40 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#b4a0ce] via-[#79628d] to-[#40334e] shadow-xl ${playing ? "ring-4 ring-accent/10" : ""}`}
          >
            <div className="absolute size-44 rounded-full border border-white/10" />
            <div className="absolute size-32 rounded-full border border-white/15" />
            <div className="absolute size-20 rounded-full border border-white/15" />
            <AudioLines
              size={51}
              strokeWidth={1}
              className="relative text-white/80"
            />
          </div>
          <h1 className="mt-5 text-[19px] font-medium tracking-[-.5px]">
            {track?.title || "Your soundtrack starts here"}
          </h1>
          <p className="mt-1 text-[10px] text-muted">
            {track?.demo
              ? "Web Dock Sessions · An original synthesized sample"
              : track?.path
                ? "Your local music"
                : "Session-only audio"}
          </p>
          <canvas
            ref={canvas}
            width={340}
            height={42}
            className="mt-2 h-8 w-full max-w-xs"
          />
          <div className="w-full max-w-xs">
            <input
              aria-label="Seek audio"
              type="range"
              className="w-full"
              min="0"
              max={duration || 1}
              step=".1"
              value={time}
              onChange={(e) => {
                const n = +e.target.value;
                if (audio.current) audio.current.currentTime = n;
                setTime(n);
              }}
            />
            <div className="flex justify-between text-[9px] tabular-nums text-muted">
              <span>{fmt(time)}</span>
              <span>{fmt(duration)}</span>
            </div>
          </div>
          <div className="my-4 flex items-center gap-5">
            <button
              className={loop ? "text-accent" : "text-muted"}
              title="Repeat track"
              onClick={() => setLoop(!loop)}
            >
              <Repeat2 size={15} />
            </button>
            <button title="Previous track" onClick={() => next(-1)}>
              <SkipBack size={19} fill="currentColor" />
            </button>
            <button
              aria-label={playing ? "Pause music" : "Play music"}
              className="grid size-11 place-items-center rounded-full bg-accent text-white shadow-lg shadow-accent/15"
              onClick={() => void toggle()}
            >
              {playing ? (
                <Pause size={20} fill="white" />
              ) : (
                <Play size={20} fill="white" className="ml-0.5" />
              )}
            </button>
            <button title="Next track" onClick={() => next()}>
              <SkipForward size={19} fill="currentColor" />
            </button>
            <button
              title="Favorite track"
              className={
                track && liked.includes(track.id)
                  ? "text-rose-500"
                  : "text-muted"
              }
              onClick={() =>
                track &&
                setLiked((a) =>
                  a.includes(track.id)
                    ? a.filter((id) => id !== track.id)
                    : [...a, track.id],
                )
              }
            >
              <Heart
                size={15}
                fill={
                  track && liked.includes(track.id) ? "currentColor" : "none"
                }
              />
            </button>
          </div>
          <div className="mb-4 flex items-center gap-2">
            <Volume2 size={13} className="text-muted" />
            <input
              aria-label="Music volume"
              type="range"
              min="0"
              max="1"
              step=".01"
              value={volume}
              onChange={(e) => setVolume(+e.target.value)}
              className="w-28"
            />
          </div>
        </div>
        <div className="px-5 pb-5">
          {queue.map((t, i) => (
            <div
              className={`flex items-center gap-2 rounded-md px-2 py-2 text-[10px] ${i === index ? "bg-accent/10 text-accent" : "text-muted hover:bg-surface-2"}`}
              key={t.id}
            >
              <button
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                onClick={() => {
                  auto.current = playing;
                  setIndex(i);
                }}
              >
                <span className="w-4 text-[9px]">
                  {i === index && playing ? <AudioLines size={12} /> : i + 1}
                </span>
                <span className="truncate">{t.title}</span>
              </button>
              <span className="text-[8px] opacity-60">
                {t.demo ? "SAMPLE" : t.path ? "SAVED" : "SESSION ONLY"}
              </span>
              <button
                title="Remove track"
                onClick={() => {
                  setQueue((q) => q.filter((v) => v.id !== t.id));
                  setIndex((n) => Math.max(0, n - (i <= n ? 1 : 0)));
                }}
              >
                <X size={10} />
              </button>
            </div>
          ))}
        </div>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="audio/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void importFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <audio
        ref={audio}
        onTimeUpdate={() => setTime(audio.current?.currentTime || 0)}
        onLoadedMetadata={() => setDuration(audio.current?.duration || 0)}
        onEnded={() => {
          if (loop) {
            audio.current!.currentTime = 0;
            void audio.current!.play();
          } else if (queue.length > 1) {
            auto.current = true;
            setIndex((i) => (i + 1) % queue.length);
          } else setPlaying(false);
        }}
      />
    </div>
  );
}
