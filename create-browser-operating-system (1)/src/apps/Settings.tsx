import { useEffect, useRef, useState } from "react";
import {
  Check,
  Code2,
  Download,
  Image,
  Info,
  Monitor,
  Palette,
  Upload,
  User,
  Volume2,
} from "lucide-react";
import {
  ask,
  notify,
  resetSettings,
  setSettings,
  useSettings,
  type AppProps,
} from "../os/store";
import {
  extname,
  formatSize,
  HOME,
  IMAGE_EXT,
  listDir,
  resetFS,
  STORAGE_LIMIT,
  totalSize,
  uniqueName,
  useFS,
  writeFile,
} from "../os/fs";
import { WALLPAPERS, resolveWallpaper } from "../os/wallpapers";
import { CRAFT_APPS } from "../os/catalog";
import { downloadText, safeURL } from "../os/persist";
import { Toggle } from "../components/ShellNavigation";
import Wallpaper from "../components/Wallpaper";
import { DockMark } from "../os/icons";
import { sfx } from "../os/sound";
const ACCENTS = [
  "#7860d7",
  "#5389cb",
  "#57998f",
  "#76a06d",
  "#d2a158",
  "#ce805f",
  "#c16d8d",
  "#a17ab4",
];
const TABS = [
  { id: "personalization", name: "Wallpaper", icon: Image },
  { id: "appearance", name: "Appearance", icon: Palette },
  { id: "display", name: "Display", icon: Monitor },
  { id: "sound", name: "Sound", icon: Volume2 },
  { id: "account", name: "Your account", icon: User },
  { id: "apps", name: "App integrations", icon: Code2 },
  { id: "system", name: "About Web Dock", icon: Info },
];
const row = (title: string, hint: string, control: React.ReactNode) => (
  <div className="setting-row">
    <div>
      {title}
      <small>{hint}</small>
    </div>
    {control}
  </div>
);
function Range({
  value,
  onChange,
  max = 100,
  min = 0,
  step = 1,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  max?: number;
  min?: number;
  step?: number;
  label: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <input
        aria-label={label}
        className="w-28 sm:w-40"
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(+e.target.value)}
      />
      <span className="w-8 text-right text-[10px] tabular-nums text-muted">
        {value}
      </span>
    </div>
  );
}
function Studio() {
  const s = useSettings();
  useFS();
  const [category, setCategory] = useState("Curated");
  const [url, setURL] = useState("");
  const upload = useRef<HTMLInputElement>(null);
  const [working, setWorking] = useState(false);
  const apply = (id: string) =>
    setSettings({
      wallpaper: id,
      savedWallpapers: [...new Set([...s.savedWallpapers, id])],
    });
  const saveUpload = async (f: File) => {
    if (!/\.(jpe?g|png|webp|gif)$/i.test(f.name)) {
      void ask.alert(
        "Choose an image",
        "Supported formats: JPG, PNG, WebP, and animated GIF.",
      );
      return;
    }
    setWorking(true);
    try {
      let data = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = reject;
        r.readAsDataURL(f);
      });
      if (f.type === "image/gif") {
        if (data.length > 2_000_000)
          throw new Error(
            "Keep animated GIFs under 1.5 MB to fit in browser storage. GIF animation is preserved, not flattened.",
          );
      } else
        data = await new Promise<string>((resolve, reject) => {
          const img = new window.Image();
          img.onload = () => {
            const scale = Math.min(1, 1920 / img.width, 1200 / img.height);
            const c = document.createElement("canvas");
            c.width = img.width * scale;
            c.height = img.height * scale;
            c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
            resolve(c.toDataURL("image/webp", 0.83));
          };
          img.onerror = () =>
            reject(new Error("This image could not be read."));
          img.src = data;
        });
      if (totalSize() + data.length > STORAGE_LIMIT * 0.8)
        throw new Error(
          "Not enough virtual drive space. Delete an old image first.",
        );
      const name = uniqueName(
        `${HOME}/Pictures`,
        f.type === "image/gif" ? f.name : f.name.replace(/\.\w+$/, ".webp"),
      );
      const path = `${HOME}/Pictures/${name}`;
      writeFile(path, data);
      apply(`file:${path}`);
      notify(
        "A fresh perspective",
        "Your wallpaper has been saved to Pictures.",
        "settings",
      );
    } catch (e) {
      void ask.alert("Could not save wallpaper", (e as Error).message);
    } finally {
      setWorking(false);
    }
  };
  const images = listDir(`${HOME}/Pictures`).filter(
    (e) => e.node.type === "file" && IMAGE_EXT.includes(extname(e.name)),
  );
  const thumb = (
    id: string,
    name: string,
    background: string,
    badge?: string,
  ) => (
    <button key={id} onClick={() => apply(id)} className="min-w-0 text-left">
      <div
        className={`wallpaper-thumb ${s.wallpaper === id ? "selected" : ""}`}
        style={{ background }}
      >
        {badge && (
          <span className="absolute bottom-1.5 left-2 text-[8px] uppercase tracking-widest text-white/80">
            {badge}
          </span>
        )}
        {s.wallpaper === id && (
          <span className="absolute right-1.5 top-1.5 grid size-4 place-items-center rounded-full bg-white text-accent">
            <Check size={10} strokeWidth={3} />
          </span>
        )}
      </div>
      <div className="mt-2 truncate text-[10px] text-muted">{name}</div>
    </button>
  );
  return (
    <>
      <div className="relative mt-5 aspect-[3.1] overflow-hidden rounded-xl border border-line shadow-sm">
        <Wallpaper preview />
        <div className="absolute bottom-3 left-4 flex items-center gap-1.5 rounded-full border border-white/20 bg-black/15 px-2.5 py-1 text-[8px] font-medium tracking-wide text-white backdrop-blur">
          <span className="size-1 rounded-full bg-green-300" /> LIVE DESKTOP
          PREVIEW
        </div>
        <div className="absolute bottom-0 left-1/2 mb-3 flex -translate-x-1/2 gap-1 rounded-md border border-white/30 bg-white/25 p-1 backdrop-blur-sm">
          {["#81b6e4", "#f9bf74", "#ac99db", "#e795a3", "#d8d4dc"].map((c) => (
            <i key={c} className="size-3 rounded" style={{ background: c }} />
          ))}
        </div>
      </div>
      <div className="mb-5 mt-6 flex flex-wrap items-center gap-1 border-b border-line pb-2">
        {["Curated", "Live", "Your pictures", "Create"].map((c) => (
          <button
            key={c}
            className={`rounded-md px-3 py-2 text-[11px] ${category === c ? "bg-accent/10 font-medium text-accent" : "text-muted hover:bg-surface-2"}`}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
        <button
          className="wd-iconbtn ml-auto"
          title="Upload wallpaper"
          onClick={() => upload.current?.click()}
        >
          <Upload size={15} />
        </button>
      </div>
      {category === "Curated" && (
        <div className="grid grid-cols-3 gap-x-4 gap-y-4 sm:grid-cols-4">
          {WALLPAPERS.map((w) => thumb(w.id, w.name, w.css))}
          {thumb(
            "dynamic",
            "Through the day",
            "linear-gradient(135deg,#454b85,#d695a2,#f2cd9d)",
            "ADAPTIVE",
          )}
        </div>
      )}
      {category === "Live" && (
        <>
          <div className="grid grid-cols-2 gap-4">
            {[
              [
                "aurora",
                "Sonoma Aurora",
                "linear-gradient(145deg,#452c6f,#dba48d)",
              ],
              [
                "mesh",
                "Floating Particle Mesh",
                "radial-gradient(at 80% 10%,#5d7780,#1b233c)",
              ],
              [
                "matrix",
                "Matrix Digital Rain",
                "repeating-linear-gradient(90deg,#123c23 0,#07170b 6px,#07170b 15px)",
              ],
              [
                "starfield",
                "Starfield Drift",
                "radial-gradient(1px 1px at 30% 50%,white,transparent),radial-gradient(1px 1px at 70% 20%,white,transparent),#151629",
              ],
            ].map(([id, name, bg]) =>
              thumb(`live:${id}`, name, bg, "LIVE CANVAS"),
            )}
          </div>
          <div className="mt-5 border-t border-line pt-2">
            {row(
              "Animation speed",
              "A slower pace uses less energy.",
              <Range
                label="Wallpaper animation speed"
                value={s.wallpaperSpeed}
                min={0.2}
                max={3}
                step={0.1}
                onChange={(wallpaperSpeed) => setSettings({ wallpaperSpeed })}
              />,
            )}
            {row(
              "Live accent",
              "Color for particles, stars, rain, and flow.",
              <input
                aria-label="Live wallpaper accent"
                type="color"
                value={s.wallpaperAccent}
                onChange={(e) =>
                  setSettings({ wallpaperAccent: e.target.value })
                }
                className="size-8 rounded"
              />,
            )}
          </div>
          <p className="text-[10px] leading-5 text-muted">
            Animations pause in hidden tabs, render at a capped frame rate, and
            respect reduced-motion preferences.
          </p>
        </>
      )}
      {category === "Your pictures" && (
        <>
          <button
            disabled={working}
            className="mb-5 flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-accent/30 bg-accent/5 p-6"
            onClick={() => upload.current?.click()}
          >
            <Upload size={21} className="text-accent" />
            <span className="text-[12px] font-medium">
              {working
                ? "Preparing your wallpaper..."
                : "Bring a little of your world"}
            </span>
            <span className="text-[10px] text-muted">
              JPG, PNG, WebP, or animated GIF. Saved on this device.
            </span>
          </button>
          <div className="grid grid-cols-3 gap-4">
            {images.map((e) =>
              thumb(
                `file:${e.path}`,
                e.name,
                resolveWallpaper(`file:${e.path}`),
              ),
            )}
          </div>
        </>
      )}
      {category === "Create" && (
        <>
          <h3 className="text-[12px] font-medium">Make a gradient</h3>
          <div className="my-4 flex items-center gap-3">
            {s.gradientColors.map((color, i) => (
              <label key={i} className="text-[9px] text-muted">
                <span className="mb-1 block">Color {i + 1}</span>
                <input
                  type="color"
                  aria-label={`Gradient color ${i + 1}`}
                  value={color}
                  onChange={(e) => {
                    const colors = [...s.gradientColors];
                    colors[i] = e.target.value;
                    setSettings({
                      gradientColors: colors,
                      wallpaper: "custom-gradient",
                    });
                  }}
                  className="h-10 w-14 rounded-lg"
                />
              </label>
            ))}
            <button
              className="wd-secondary mt-4"
              onClick={() =>
                setSettings({
                  gradientColors:
                    s.gradientColors.length === 3
                      ? s.gradientColors.slice(0, 2)
                      : [...s.gradientColors, "#6f8ab6"],
                  wallpaper: "custom-gradient",
                })
              }
            >
              {s.gradientColors.length === 3 ? "2 colors" : "+ Third color"}
            </button>
          </div>
          {row(
            "Angle",
            "Set the direction of your gradient.",
            <Range
              label="Gradient angle"
              value={s.gradientAngle}
              max={360}
              onChange={(gradientAngle) =>
                setSettings({ gradientAngle, wallpaper: "custom-gradient" })
              }
            />,
          )}
          <button
            className="wd-primary"
            onClick={() => apply("custom-gradient")}
          >
            Use gradient
          </button>
          <div className="mt-5 border-t border-line pt-3">
            {row(
              "Or keep it simple",
              "A solid color, nothing more.",
              <div className="flex gap-2">
                <input
                  type="color"
                  value={s.solidColor}
                  onChange={(e) =>
                    setSettings({
                      solidColor: e.target.value,
                      wallpaper: "solid",
                    })
                  }
                />
                <button className="wd-secondary" onClick={() => apply("solid")}>
                  Use color
                </button>
              </div>,
            )}
          </div>
        </>
      )}
      <input
        ref={upload}
        className="hidden"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(e) => {
          if (e.target.files?.[0]) void saveUpload(e.target.files[0]);
          e.target.value = "";
        }}
      />
      <div className="studio-section">
        <h3 className="text-[12px] font-semibold">
          A window to somewhere else
        </h3>
        <p className="mb-3 mt-1 text-[10px] text-muted">
          Use an image URL, or a looping MP4 / WebM video.
        </p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const safe = safeURL(url);
            if (!safe) {
              void ask.alert(
                "Invalid URL",
                "Use a complete http:// or https:// image or video address.",
              );
              return;
            }
            apply(
              `${/\.(mp4|webm)(\?|$)/i.test(safe) ? "video" : "url"}:${safe}`,
            );
          }}
        >
          <input
            aria-label="Wallpaper image or video URL"
            className="wd-input flex-1"
            value={url}
            onChange={(e) => setURL(e.target.value)}
            placeholder="https://your-corner-of-the-internet.com/wallpaper.jpg"
          />
          <button className="wd-primary">Apply</button>
        </form>
      </div>
      <div className="studio-section">
        <h3 className="text-[12px] font-semibold">The finishing touches</h3>
        {row(
          "Background fit",
          "How your image fills the screen.",
          <select
            className="wd-input"
            value={s.wallpaperFit}
            onChange={(e) =>
              setSettings({
                wallpaperFit: e.target.value as typeof s.wallpaperFit,
              })
            }
          >
            {["cover", "contain", "stretch", "tile"].map((v) => (
              <option key={v} value={v}>
                {v[0].toUpperCase() + v.slice(1)}
              </option>
            ))}
          </select>,
        )}
        {row(
          "Background blur",
          "A softer focus. 0-20 px.",
          <Range
            label="Background blur"
            value={s.wallpaperBlur}
            max={20}
            onChange={(wallpaperBlur) => setSettings({ wallpaperBlur })}
          />,
        )}
        {row(
          "Dimming",
          "Let your work take the spotlight.",
          <Range
            label="Wallpaper dimming"
            value={s.wallpaperDim}
            max={75}
            onChange={(wallpaperDim) => setSettings({ wallpaperDim })}
          />,
        )}
        {row(
          "Overlay tint",
          "A wash of your favorite color.",
          <div className="flex items-center gap-2">
            <input
              className="size-6"
              type="color"
              value={s.wallpaperTint}
              onChange={(e) => setSettings({ wallpaperTint: e.target.value })}
            />
            <Range
              label="Overlay tint strength"
              value={s.wallpaperTintAmount}
              max={70}
              onChange={(wallpaperTintAmount) =>
                setSettings({ wallpaperTintAmount })
              }
            />
          </div>,
        )}
      </div>
      <div className="studio-section">
        {row(
          "A change of scenery",
          "Shuffle your saved wallpapers automatically.",
          <Toggle
            on={s.slideshow}
            onChange={(slideshow) => setSettings({ slideshow })}
          />,
        )}
        {row(
          "Change every",
          `${s.savedWallpapers.length} wallpapers in your collection.`,
          <select
            className="wd-input"
            value={s.slideshowMinutes}
            onChange={(e) => setSettings({ slideshowMinutes: +e.target.value })}
          >
            {[1, 5, 10, 15, 30, 60].map((n) => (
              <option key={n} value={n}>
                {n} minutes
              </option>
            ))}
          </select>,
        )}
      </div>
    </>
  );
}
export default function SettingsApp({ props }: AppProps) {
  const [tab, setTab] = useState(props.tab || "personalization");
  const s = useSettings();
  useFS();
  const [username, setUsername] = useState(s.userName);
  const [craftBase, setCraftBase] = useState(s.craftBase);
  const [customUrls, setUrls] = useState(s.craftURLs);
  useEffect(() => {
    if (props.tab) setTab(props.tab);
  }, [props.tab]);
  const used = totalSize();
  return (
    <div className="flex h-full">
      <aside className="wd-sidebar">
        <h2 className="nav-text mb-4 px-3 text-[13px] font-semibold">
          System Settings
        </h2>
        {TABS.map((t) => (
          <button
            key={t.id}
            title={t.name}
            className={`wd-nav ${tab === t.id ? "active" : ""}`}
            onClick={() => setTab(t.id)}
          >
            <t.icon size={15} />
            <span className="nav-text">{t.name}</span>
          </button>
        ))}
        <div className="nav-text mt-auto p-3 text-[9px] text-muted">
          A desktop that feels like you.
          <br />
          <span className="mt-1 block opacity-60">Web Dock 2.0</span>
        </div>
      </aside>
      <main className="min-w-0 flex-1 overflow-auto p-5 sm:p-7">
        <h1 className="wd-heading">
          {tab === "personalization"
            ? "A change of scenery."
            : TABS.find((t) => t.id === tab)?.name}
        </h1>
        <p className="mt-1.5 text-[11px] text-muted">
          {tab === "personalization"
            ? "Make the view your own. Every change happens live."
            : "Your preferences, right where you need them."}
        </p>
        {tab === "personalization" ? (
          <Studio />
        ) : tab === "appearance" ? (
          <>
            <div className="studio-section">
              <h2 className="text-[12px] font-semibold">
                Choose your perspective
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {["mac", "windows"].map((l) => (
                  <button
                    key={l}
                    onClick={() =>
                      setSettings({ layout: l as "mac" | "windows" })
                    }
                    className={`rounded-xl border-2 p-4 text-left ${s.layout === l ? "border-accent/60 bg-accent/5" : "border-line"}`}
                  >
                    <div className="mb-4 flex h-20 items-end justify-center rounded-md border border-line bg-gradient-to-br from-[#d5bacf] to-[#8591b8]">
                      <div
                        className={`mb-2 h-3 bg-white/60 ${l === "mac" ? "w-20 rounded-md" : "w-full"}`}
                      />
                    </div>
                    <span className="text-[12px] font-medium">
                      {l === "mac" ? "macOS" : "Windows 11"}
                    </span>
                    <small className="mt-1 block text-[10px] text-muted">
                      {l === "mac"
                        ? "Menu bar. Floating dock. A classic."
                        : "Centered taskbar. Familiar controls."}
                    </small>
                  </button>
                ))}
              </div>
            </div>
            <div className="studio-section">
              {row(
                "Dark appearance",
                "Set the mood for your workspace.",
                <Toggle
                  on={s.theme === "dark"}
                  onChange={(v) => setSettings({ theme: v ? "dark" : "light" })}
                />,
              )}
              {row(
                "Transparency",
                "A little of the world behind your windows.",
                <Toggle
                  on={s.transparency}
                  onChange={(transparency) => setSettings({ transparency })}
                />,
              )}
            </div>
            <div className="studio-section">
              <h2 className="text-[12px] font-semibold">Accent color</h2>
              <div className="mt-4 flex gap-3">
                {ACCENTS.map((c) => (
                  <button
                    key={c}
                    aria-label={`Accent ${c}`}
                    className={`grid size-7 place-items-center rounded-full ${s.accent === c ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""}`}
                    style={{ background: c }}
                    onClick={() => setSettings({ accent: c })}
                  >
                    {s.accent === c && (
                      <Check size={13} className="text-white" />
                    )}
                  </button>
                ))}
                <input
                  aria-label="Custom accent"
                  type="color"
                  className="size-7"
                  value={s.accent}
                  onChange={(e) => setSettings({ accent: e.target.value })}
                />
              </div>
            </div>
          </>
        ) : tab === "display" ? (
          <>
            <div className="studio-section">
              {row(
                "Screen brightness",
                "Dim Web Dock without changing your device settings.",
                <Range
                  label="Screen brightness"
                  value={s.brightness}
                  min={25}
                  onChange={(brightness) => setSettings({ brightness })}
                />,
              )}
              {row(
                "Night Light",
                "Warmer colors for later hours.",
                <Toggle
                  on={s.nightLight}
                  onChange={(nightLight) => setSettings({ nightLight })}
                />,
              )}
              {row(
                "Warmth",
                "Find a comfortable balance.",
                <Range
                  label="Night Light warmth"
                  value={s.nightWarmth}
                  max={70}
                  onChange={(nightWarmth) => setSettings({ nightWarmth })}
                />,
              )}
              {row(
                "24-hour clock",
                "Time, how you like it.",
                <Toggle
                  on={s.clock24}
                  onChange={(clock24) => setSettings({ clock24 })}
                />,
              )}
            </div>
            <div className="studio-section">
              {row(
                "Screen resolution",
                "Reported by your browser.",
                <span className="text-muted">
                  {innerWidth} x {innerHeight}
                </span>,
              )}
            </div>
          </>
        ) : tab === "sound" ? (
          <div className="studio-section">
            {row(
              "Master volume",
              "For Web Dock audio and system sounds.",
              <Range
                label="Master volume"
                value={s.volume}
                onChange={(volume) => setSettings({ volume })}
              />,
            )}
            {row(
              "Mute audio",
              "A little peace and quiet.",
              <Toggle
                on={s.muted}
                onChange={(muted) => setSettings({ muted })}
              />,
            )}
            <button className="wd-secondary mt-3" onClick={() => sfx.startup()}>
              Play a test sound
            </button>
          </div>
        ) : tab === "account" ? (
          <div className="studio-section">
            <div className="mb-6 flex items-center gap-4">
              <div className="grid size-16 place-items-center rounded-full bg-accent/15 text-2xl text-accent">
                {s.userName[0]}
              </div>
              <div>
                <h2 className="text-lg font-medium">{s.userName}</h2>
                <p className="text-[11px] text-muted">
                  A local account. No sign-up, no tracking.
                </p>
              </div>
            </div>
            <label className="mb-2 block text-[11px]">Your name</label>
            <input
              className="wd-input w-full"
              value={username}
              maxLength={24}
              onChange={(e) => setUsername(e.target.value)}
              onBlur={() =>
                setSettings({ userName: username.trim() || "Alex" })
              }
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            />
            <p className="mt-3 text-[10px] text-muted">
              Your home folder is {HOME}.
            </p>
          </div>
        ) : tab === "apps" ? (
          <>
            <div className="studio-section">
              <h2 className="text-[12px] font-semibold">Your ArtCraft host</h2>
              <p className="my-2 text-[10px] leading-5 text-muted">
                Default browser builds use artcraftsuite.org. To self-host, set
                a base URL; Web Dock appends /app-name/. Override individual
                apps below. FilmCraft needs a compatible deployment. These apps
                require the internet and may need WebGL2 or WebGPU.
              </p>
              <div className="flex gap-2">
                <input
                  aria-label="ArtCraft base URL"
                  className="wd-input flex-1"
                  value={craftBase}
                  onChange={(e) => setCraftBase(e.target.value)}
                />
                <button
                  className="wd-primary"
                  onClick={() => {
                    if (safeURL(craftBase)) {
                      setSettings({ craftBase });
                      notify("App host saved");
                    } else
                      void ask.alert(
                        "Invalid URL",
                        "Enter a complete HTTP or HTTPS address.",
                      );
                  }}
                >
                  Save
                </button>
              </div>
            </div>
            <div className="studio-section">
              <h2 className="mb-3 text-[12px] font-semibold">
                Individual app URLs
              </h2>
              {CRAFT_APPS.map((a) => (
                <label key={a.id} className="mb-3 flex items-center gap-3">
                  <span className="w-24 text-[10px] text-muted">{a.name}</span>
                  <input
                    className="wd-input flex-1 !text-[10px]"
                    value={customUrls[a.id] || ""}
                    placeholder="Use base URL"
                    onChange={(e) =>
                      setUrls((u) => ({ ...u, [a.id]: e.target.value }))
                    }
                  />
                </label>
              ))}
              <button
                className="wd-primary"
                onClick={() => {
                  if (Object.values(customUrls).some((u) => u && !safeURL(u))) {
                    void ask.alert(
                      "Invalid app address",
                      "App addresses must start with http:// or https://.",
                    );
                    return;
                  }
                  setSettings({ craftURLs: customUrls });
                  notify("App addresses saved");
                }}
              >
                Save app addresses
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="studio-section">
              <div className="mb-5 flex items-center gap-3">
                <div className="grid size-14 place-items-center rounded-2xl bg-accent text-white">
                  <DockMark size={31} />
                </div>
                <div>
                  <h2 className="text-[27px] font-semibold tracking-[-1px]">
                    Web Dock
                  </h2>
                  <p className="text-[11px] text-muted">
                    Version 2.0 · Your desktop, anywhere.
                  </p>
                </div>
              </div>
              {[
                ["Architecture", "One HTML file. Every modern browser."],
                ["Platform", navigator.platform || "Web"],
                [
                  "CPU cores",
                  String(navigator.hardwareConcurrency || "Not available"),
                ],
                [
                  "Device memory",
                  (navigator as any).deviceMemory
                    ? `${(navigator as any).deviceMemory} GB`
                    : "Not exposed by this browser",
                ],
                ["Storage", `${formatSize(used)} used (browser quota varies)`],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="flex justify-between gap-5 border-b border-line py-3 text-[11px]"
                >
                  <span className="text-muted">{k}</span>
                  <span className="text-right">{v}</span>
                </div>
              ))}
              <div className="my-3 h-1.5 overflow-hidden rounded-full bg-surface-3">
                <div
                  className="h-full bg-accent"
                  style={{
                    width: `${Math.max(2, (used / STORAGE_LIMIT) * 100)}%`,
                  }}
                />
              </div>
              <p className="text-[10px] leading-5 text-muted">
                Files and preferences stay in localStorage for this browser and
                origin. Clearing site data deletes them. Private browsing may
                not preserve data. External apps are online integrations, not
                bundled binaries.
              </p>
            </div>
            <div className="studio-section">
              <button
                className="wd-secondary"
                onClick={() => {
                  const data: Record<string, string> = {};
                  for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i)!;
                    if (k.startsWith("webdock."))
                      data[k] = localStorage.getItem(k)!;
                  }
                  downloadText(
                    "webdock-backup.json",
                    JSON.stringify(data, null, 2),
                    "application/json",
                  );
                }}
              >
                <Download size={13} /> Export workspace backup
              </button>
            </div>
            <div className="studio-section">
              {row(
                "Reset preferences",
                "Keep your files, start fresh with settings.",
                <button
                  className="wd-secondary"
                  onClick={async () => {
                    if (
                      await ask.confirm(
                        "Reset settings?",
                        "Your files will not be changed.",
                        "Reset",
                      )
                    )
                      resetSettings();
                  }}
                >
                  Reset
                </button>,
              )}
              {row(
                "Reset virtual drive",
                "Permanently remove your files. Export a backup first.",
                <button
                  className="wd-secondary !text-red-500"
                  onClick={async () => {
                    if (
                      await ask.confirm(
                        "Erase the virtual drive?",
                        "This permanently removes all files and restores sample files.",
                        "Erase",
                        true,
                      )
                    )
                      resetFS();
                  }}
                >
                  Erase files
                </button>,
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
