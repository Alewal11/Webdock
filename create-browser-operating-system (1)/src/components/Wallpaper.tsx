import { useEffect, useRef, useState } from "react";
import { SONOMA } from "../os/backgroundAsset";
import { resolveWallpaper, WALLPAPERS } from "../os/wallpapers";
import { fileToImageSrc, getNode, useFS } from "../os/fs";
import { os, setSettings, useSettings, type Settings } from "../os/store";

export function nextWallpaper() {
  const s = os.get().settings;
  const ids = s.savedWallpapers.length
    ? s.savedWallpapers
    : WALLPAPERS.map((w) => w.id);
  const current = ids.indexOf(s.wallpaper);
  const next = s.slideshow
    ? ids.filter((id) => id !== s.wallpaper)[
        Math.floor(Math.random() * Math.max(1, ids.length - 1))
      ]
    : ids[(current + 1) % ids.length];
  setSettings({ wallpaper: next || ids[0] });
}
function adaptive(hour: number) {
  const stops = [
    { time: 0, colors: ["#11182e", "#34234d", "#56436f"] },
    { time: 5, colors: ["#514a79", "#a07a96", "#e0ac9d"] },
    { time: 8, colors: ["#8274b0", "#e6ada2", "#ffe2aa"] },
    { time: 13, colors: ["#538fbe", "#9bc8d9", "#e7e3d7"] },
    { time: 18, colors: ["#5d3d71", "#cb7d8b", "#f2b38c"] },
    { time: 21, colors: ["#11182e", "#34234d", "#56436f"] },
    { time: 24, colors: ["#11182e", "#34234d", "#56436f"] },
  ];
  const index = Math.max(0, stops.findIndex((s) => s.time > hour) - 1);
  const from = stops[index],
    to = stops[index + 1];
  const amount = (hour - from.time) / (to.time - from.time);
  const colors = from.colors.map((hex, i) => {
    const a = parseInt(hex.slice(1), 16),
      b = parseInt(to.colors[i].slice(1), 16);
    return `rgb(${[16, 8, 0].map((shift) => Math.round(((a >> shift) & 255) * (1 - amount) + ((b >> shift) & 255) * amount)).join(",")})`;
  });
  return `linear-gradient(155deg,${colors[0]},${colors[1]} 65%,${colors[2]})`;
}
export function LiveCanvas({
  mode,
  speed,
  accent,
}: {
  mode: string;
  speed: number;
  accent: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext("2d", { alpha: false });
    if (!g) return;
    let width = 0,
      height = 0,
      raf = 0,
      last = 0,
      t = 0;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const resize = () => {
      const r = c.getBoundingClientRect();
      width = c.width = Math.max(1, Math.floor(r.width * 0.8));
      height = c.height = Math.max(1, Math.floor(r.height * 0.8));
    };
    const obs = new ResizeObserver(resize);
    obs.observe(c);
    resize();
    const points = Array.from({ length: 65 }, (_, i) => ({
      x: (Math.sin(i * 83.2) + 1) / 2,
      y: (Math.cos(i * 47.7) + 1) / 2,
      z: (i + 1) / 65,
    }));
    const drops = Array.from(
      { length: 150 },
      (_, i) => (Math.sin(i * 17) + 1) * 25,
    );
    const render = (now: number) => {
      raf = requestAnimationFrame(render);
      if (
        document.hidden ||
        now - last < (mode === "matrix" ? 65 : 33) ||
        (reduced && t > 0)
      )
        return;
      last = now;
      t += 0.012 * speed;
      if (mode === "matrix") {
        g.fillStyle = "rgba(5,15,12,.13)";
        g.fillRect(0, 0, width, height);
        g.font = "14px monospace";
        while (drops.length < Math.ceil(width / 17))
          drops.push(Math.random() * 30);
        for (let i = 0; i < Math.ceil(width / 17); i++) {
          g.fillStyle = i % 7 === 0 ? "#e3ffde" : accent;
          g.fillText(
            String.fromCharCode(0x30a0 + Math.floor(Math.random() * 90)),
            i * 17,
            drops[i] * 17,
          );
          if (drops[i] * 17 > height && Math.random() > 0.975) drops[i] = 0;
          drops[i] += speed;
        }
      } else if (mode === "starfield") {
        g.fillStyle = "#0b0e20";
        g.fillRect(0, 0, width, height);
        for (const p of points) {
          const z = ((p.z + t * 0.07) % 1) + 0.08;
          const x = width / 2 + ((p.x - 0.5) * width) / z;
          const y = height / 2 + ((p.y - 0.5) * height) / z;
          g.fillStyle = accent;
          g.globalAlpha = Math.min(1, 0.3 + 1 - z);
          g.beginPath();
          g.arc(x, y, Math.max(0.5, (1 - z) * 2.4), 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = 1;
      } else if (mode === "mesh") {
        g.fillStyle = "#141828";
        g.fillRect(0, 0, width, height);
        const ps = points.map((p, i) => ({
          x: ((p.x + Math.sin(t * 0.1 + i) * 0.035 + 1) % 1) * width,
          y: ((p.y + Math.cos(t * 0.08 + i) * 0.05 + 1) % 1) * height,
        }));
        g.strokeStyle = accent;
        g.fillStyle = accent;
        ps.forEach((p, i) => {
          for (let j = i + 1; j < ps.length; j++) {
            const d = Math.hypot(p.x - ps[j].x, p.y - ps[j].y);
            if (d < 120) {
              g.globalAlpha = (1 - d / 120) * 0.3;
              g.beginPath();
              g.moveTo(p.x, p.y);
              g.lineTo(ps[j].x, ps[j].y);
              g.stroke();
            }
          }
          g.globalAlpha = 0.8;
          g.beginPath();
          g.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
          g.fill();
        });
        g.globalAlpha = 1;
      } else {
        const bg = g.createLinearGradient(0, 0, width, height);
        bg.addColorStop(0, "#25153f");
        bg.addColorStop(0.5, "#5b3f6a");
        bg.addColorStop(1, "#a16c8b");
        g.fillStyle = bg;
        g.fillRect(0, 0, width, height);
        for (let i = 0; i < 8; i++) {
          const grad = g.createLinearGradient(0, height * 0.2, width, height);
          grad.addColorStop(0, ["#ab7cba", "#de8f91", accent][i % 3]);
          grad.addColorStop(1, ["#ecac8c", "#452e67", "#9058a5"][i % 3]);
          g.fillStyle = grad;
          g.globalAlpha = 0.64;
          g.beginPath();
          g.moveTo(-100, height);
          g.bezierCurveTo(
            width * 0.05,
            height * (0.3 + i * 0.07) + Math.sin(t * 0.18 + i) * 40,
            width * 0.9,
            -height * 0.55 + i * height * 0.14,
            width + 100,
            height * 0.3 + i * 70,
          );
          g.lineTo(width + 100, height + 100);
          g.closePath();
          g.fill();
        }
        g.globalAlpha = 1;
      }
    };
    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
    };
  }, [mode, speed, accent]);
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" />;
}
export default function Wallpaper({
  className = "",
  preview = false,
  override,
}: {
  className?: string;
  preview?: boolean;
  override?: Partial<Settings>;
}) {
  const settings = useSettings();
  const s = { ...settings, ...override };
  useFS();
  const localHour = () => new Date().getHours() + new Date().getMinutes() / 60;
  const [hour, setHour] = useState(localHour);
  useEffect(() => {
    const t = setInterval(() => setHour(localHour()), 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!s.slideshow || preview) return;
    const t = setInterval(
      nextWallpaper,
      Math.max(0.1, s.slideshowMinutes) * 60000,
    );
    return () => clearInterval(t);
  }, [s.slideshow, s.slideshowMinutes, preview]);
  const id = s.wallpaper;
  let bg =
    id === "dynamic"
      ? adaptive(hour)
      : id === "custom-gradient"
        ? `linear-gradient(${s.gradientAngle}deg,${s.gradientColors.join(",")})`
        : id === "solid"
          ? s.solidColor
          : resolveWallpaper(id);
  let image: string | null =
    id === "sonoma" ? SONOMA : id.startsWith("url:") ? id.slice(4) : null;
  if (id.startsWith("file:")) {
    const n = getNode(id.slice(5));
    if (n?.type === "file") image = fileToImageSrc(n.content);
  }
  const video = id.startsWith("video:");
  if (image || video || id.startsWith("live:")) bg = "#231d30";
  const fit =
    s.wallpaperFit === "stretch"
      ? "fill"
      : s.wallpaperFit === "contain"
        ? "contain"
        : "cover";
  return (
    <div
      className={`absolute inset-0 overflow-hidden ${className}`}
      style={{ background: bg }}
    >
      <div
        className="absolute -inset-6"
        style={{
          background: bg,
          filter: `blur(${s.wallpaperBlur}px)`,
          transition: "background 1.5s ease,filter .3s",
        }}
      >
        {image &&
          (s.wallpaperFit === "tile" ? (
            <div
              className="absolute inset-0"
              style={{
                backgroundImage: `url(${JSON.stringify(image)})`,
                backgroundSize: "300px",
                backgroundRepeat: "repeat",
              }}
            />
          ) : (
            <img
              src={image}
              alt=""
              className="h-full w-full"
              style={{ objectFit: fit }}
            />
          ))}
        {video && (
          <video
            src={id.slice(6)}
            muted
            autoPlay
            loop
            playsInline
            className="h-full w-full"
            style={{ objectFit: fit }}
          />
        )}
        {id.startsWith("live:") && (
          <LiveCanvas
            mode={id.slice(5)}
            speed={s.wallpaperSpeed}
            accent={s.wallpaperAccent}
          />
        )}
      </div>
      <div
        className="pointer-events-none absolute inset-0 bg-black"
        style={{ opacity: s.wallpaperDim / 100 }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: s.wallpaperTint,
          opacity: s.wallpaperTintAmount / 100,
        }}
      />
    </div>
  );
}
