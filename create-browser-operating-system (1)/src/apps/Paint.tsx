import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Circle,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FilePlus,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Minus,
  PaintBucket,
  Pencil,
  Pipette,
  Plus,
  Redo2,
  Save,
  Square,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  ask,
  notify,
  registerCloseGuard,
  setSettings,
  setWindowTitle,
  type AppProps,
} from "../os/store";
import {
  basename,
  fileToImageSrc,
  HOME,
  IMAGE_EXT,
  readFile,
  uniqueName,
  writeFile,
} from "../os/fs";
import { useAppCommands } from "../os/appCommands";
type Tool =
  "brush" | "eraser" | "fill" | "picker" | "line" | "rect" | "ellipse";
interface Layer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  backing: HTMLCanvasElement;
  undo: ImageData[];
  redo: ImageData[];
}
const COLORS = [
  "#242334",
  "#ffffff",
  "#a3a2ae",
  "#cf6683",
  "#ec896c",
  "#f4c576",
  "#87b285",
  "#60aaa7",
  "#759bd0",
  "#aa8cc9",
  "#66578f",
  "#966d58",
];
function makeLayer(name: string, w: number, h: number, white = false): Layer {
  const backing = document.createElement("canvas");
  backing.width = w;
  backing.height = h;
  if (white) {
    const g = backing.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
  }
  return {
    id: `${Date.now()}-${Math.random()}`,
    name,
    visible: true,
    opacity: 1,
    backing,
    undo: [],
    redo: [],
  };
}
const TOOLS = [
  { id: "brush", label: "Brush", icon: Pencil },
  { id: "eraser", label: "Eraser", icon: Eraser },
  { id: "fill", label: "Fill", icon: PaintBucket },
  { id: "picker", label: "Color picker", icon: Pipette },
  { id: "line", label: "Line", icon: Minus },
  { id: "rect", label: "Rectangle", icon: Square },
  { id: "ellipse", label: "Ellipse", icon: Circle },
] as const;
export default function Paint({ winId, props }: AppProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [layers, setLayers] = useState<Layer[]>([]);
  const layerRef = useRef<Layer[]>([]);
  layerRef.current = layers;
  const [active, setActive] = useState("");
  const activeRef = useRef(active);
  activeRef.current = active;
  const [tool, setTool] = useState<Tool>("brush");
  const [color, setColor] = useState("#66578f");
  const [size, setSize] = useState(5);
  const [filled, setFilled] = useState(false);
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;
  const [path, setPath] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState({ w: 900, h: 560 });
  const [panel, setPanel] = useState(true);
  const [, refresh] = useState(0);
  const stroke = useRef<{
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    original: ImageData;
  } | null>(null);
  const current = layers.find((l) => l.id === active);
  const render = () => {
    const c = canvas.current;
    if (!c) return;
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    for (const l of layerRef.current)
      if (l.visible) {
        g.globalAlpha = l.opacity;
        g.drawImage(l.backing, 0, 0);
      }
    g.globalAlpha = 1;
  };
  const load = (p: string) => {
    try {
      const image = new window.Image();
      image.onload = () => {
        const scale = Math.min(1, 1500 / image.width, 1000 / image.height);
        const w = Math.round(image.width * scale),
          h = Math.round(image.height * scale);
        const l = makeLayer("Image", w, h);
        l.backing.getContext("2d")!.drawImage(image, 0, 0, w, h);
        setDimensions({ w, h });
        setLayers([l]);
        setActive(l.id);
        setPath(p);
        setDirty(false);
      };
      image.onerror = () =>
        void ask.alert(
          "Could not open image",
          "This file is not a supported image.",
        );
      image.src = fileToImageSrc(readFile(p));
    } catch (e) {
      void ask.alert("Could not open image", (e as Error).message);
    }
  };
  useEffect(() => {
    const l = makeLayer("Background", 900, 560, true);
    setLayers([l]);
    setActive(l.id);
    if (props.path) load(props.path);
  }, []);
  useEffect(render, [layers, dimensions]);
  useEffect(
    () =>
      setWindowTitle(
        winId,
        `${dirty ? "* " : ""}${path ? basename(path) : "Untitled"} - Paint`,
      ),
    [winId, dirty, path],
  );
  useEffect(
    () =>
      registerCloseGuard(
        winId,
        async () =>
          !dirtyRef.current ||
          (await ask.confirm(
            "Keep your drawing?",
            "Your drawing has unsaved changes. Save a PNG before closing, or discard it.",
            "Discard",
            true,
          )),
      ),
    [winId],
  );
  const saveHistory = (l: Layer) => {
    l.undo.push(
      l.backing
        .getContext("2d")!
        .getImageData(0, 0, dimensions.w, dimensions.h),
    );
    if (l.undo.length > 18) l.undo.shift();
    l.redo = [];
    refresh((n) => n + 1);
  };
  const undo = (redo = false) => {
    if (!current) return;
    const from = redo ? current.redo : current.undo,
      to = redo ? current.undo : current.redo;
    const image = from.pop();
    if (!image) return;
    const g = current.backing.getContext("2d")!;
    to.push(g.getImageData(0, 0, dimensions.w, dimensions.h));
    g.putImageData(image, 0, 0);
    render();
    setDirty(true);
    refresh((n) => n + 1);
  };
  const point = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * dimensions.w,
      y: ((e.clientY - r.top) / r.height) * dimensions.h,
    };
  };
  const fill = (g: CanvasRenderingContext2D, x: number, y: number) => {
    const image = g.getImageData(0, 0, dimensions.w, dimensions.h),
      data = image.data,
      w = dimensions.w,
      h = dimensions.h;
    const x0 = Math.max(0, Math.min(w - 1, Math.floor(x))),
      y0 = Math.max(0, Math.min(h - 1, Math.floor(y)));
    const index = (y0 * w + x0) * 4,
      target = [data[index], data[index + 1], data[index + 2], data[index + 3]];
    const hex = parseInt(color.slice(1), 16),
      next = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255, 255];
    const matches = (i: number) =>
      Math.abs(data[i] - target[0]) +
        Math.abs(data[i + 1] - target[1]) +
        Math.abs(data[i + 2] - target[2]) +
        Math.abs(data[i + 3] - target[3]) <
      24;
    if (target.every((v, i) => v === next[i])) return;
    const stack = [x0, y0];
    const visited = new Uint8Array(w * h);
    while (stack.length) {
      const yy = stack.pop()!,
        xx = stack.pop()!,
        pixel = yy * w + xx,
        idx = pixel * 4;
      if (visited[pixel] || !matches(idx)) continue;
      visited[pixel] = 1;
      data[idx] = next[0];
      data[idx + 1] = next[1];
      data[idx + 2] = next[2];
      data[idx + 3] = 255;
      if (xx > 0) stack.push(xx - 1, yy);
      if (xx < w - 1) stack.push(xx + 1, yy);
      if (yy > 0) stack.push(xx, yy - 1);
      if (yy < h - 1) stack.push(xx, yy + 1);
    }
    g.putImageData(image, 0, 0);
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || !current?.visible) return;
    const { x, y } = point(e);
    if (tool === "picker") {
      const p = canvas.current!.getContext("2d")!.getImageData(x, y, 1, 1).data;
      setColor(
        `#${[p[0], p[1], p[2]].map((n) => n.toString(16).padStart(2, "0")).join("")}`,
      );
      setTool("brush");
      return;
    }
    const g = current.backing.getContext("2d", { willReadFrequently: true })!;
    saveHistory(current);
    setDirty(true);
    if (tool === "fill") {
      fill(g, x, y);
      render();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const original = g.getImageData(0, 0, dimensions.w, dimensions.h);
    stroke.current = { startX: x, startY: y, lastX: x, lastY: y, original };
    g.lineWidth = tool === "eraser" ? size * 3 : size;
    g.lineJoin = g.lineCap = "round";
    g.strokeStyle = g.fillStyle = color;
    g.globalCompositeOperation =
      tool === "eraser" ? "destination-out" : "source-over";
    if (tool === "brush" || tool === "eraser") {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 0.01, y + 0.01);
      g.stroke();
      render();
    }
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = stroke.current;
    if (!st || !current) return;
    const { x, y } = point(e);
    const g = current.backing.getContext("2d")!;
    if (tool === "brush" || tool === "eraser") {
      g.beginPath();
      g.moveTo(st.lastX, st.lastY);
      g.lineTo(x, y);
      g.stroke();
      st.lastX = x;
      st.lastY = y;
    } else {
      g.putImageData(st.original, 0, 0);
      g.beginPath();
      if (tool === "line") {
        g.moveTo(st.startX, st.startY);
        g.lineTo(x, y);
      } else if (tool === "rect")
        g.rect(st.startX, st.startY, x - st.startX, y - st.startY);
      else
        g.ellipse(
          (st.startX + x) / 2,
          (st.startY + y) / 2,
          Math.abs(x - st.startX) / 2,
          Math.abs(y - st.startY) / 2,
          0,
          0,
          Math.PI * 2,
        );
      if (filled && tool !== "line") g.fill();
      g.stroke();
    }
    render();
  };
  const newDoc = async () => {
    if (
      dirty &&
      !(await ask.confirm(
        "Start a fresh canvas?",
        "Your unsaved drawing will be discarded.",
        "New canvas",
        true,
      ))
    )
      return;
    const l = makeLayer("Background", 900, 560, true);
    setLayers([l]);
    setActive(l.id);
    setDimensions({ w: 900, h: 560 });
    setPath(null);
    setDirty(false);
  };
  const save = async (wallpaper = false) => {
    let p = path;
    if (wallpaper)
      p = `${HOME}/Pictures/${uniqueName(`${HOME}/Pictures`, "My wallpaper.png")}`;
    else if (!p || !p.endsWith(".png"))
      p = await ask.pickFile("save", `${HOME}/Pictures`, "Untitled.png", [
        "png",
      ]);
    if (!p) return;
    try {
      render();
      writeFile(p, canvas.current!.toDataURL("image/png"));
      setPath(p);
      setDirty(false);
      if (wallpaper) setSettings({ wallpaper: `file:${p}` });
      notify(
        wallpaper ? "Your drawing, front and center." : "Drawing saved",
        basename(p),
        "paint",
      );
    } catch (e) {
      void ask.alert("Could not save drawing", (e as Error).message);
    }
  };
  const updateLayer = (id: string, patch: Partial<Layer>) => {
    setLayers((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    setDirty(true);
  };
  useAppCommands(winId, "paint", (cmd, payload) => {
    if (cmd === "new") void newDoc();
    else if (cmd === "open")
      void ask
        .pickFile("open", `${HOME}/Pictures`, undefined, IMAGE_EXT)
        .then((p) => p && load(p));
    else if (cmd === "save") void save(false);
    else if (cmd === "set-wallpaper") void save(true);
    else if (cmd === "undo") undo(false);
    else if (cmd === "redo") undo(true);
    else if (cmd === "tool" && payload) setTool(payload);
    else if (cmd === "add-layer") {
      if (layers.length < 8) {
        const l = makeLayer(
          `Layer ${layers.length + 1}`,
          dimensions.w,
          dimensions.h,
        );
        setLayers((ls) => [...ls, l]);
        setActive(l.id);
        setDirty(true);
      }
    } else if (cmd === "toggle-layers") setPanel((p) => !p);
  });
  return (
    <div
      className="flex h-full flex-col outline-none"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
          e.preventDefault();
          undo(e.shiftKey);
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          void save();
        }
      }}
    >
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-line bg-surface-2 px-3 py-2">
        <button
          className="wd-iconbtn"
          title="New canvas"
          onClick={() => void newDoc()}
        >
          <FilePlus size={15} />
        </button>
        <button
          className="wd-iconbtn"
          title="Open image"
          onClick={async () => {
            if (
              dirty &&
              !(await ask.confirm(
                "Open another image?",
                "Unsaved changes will be lost.",
                "Open",
                true,
              ))
            )
              return;
            const p = await ask.pickFile(
              "open",
              `${HOME}/Pictures`,
              undefined,
              IMAGE_EXT,
            );
            if (p) load(p);
          }}
        >
          <FolderOpen size={15} />
        </button>
        <button
          className="wd-iconbtn"
          title="Save PNG"
          onClick={() => void save()}
        >
          <Save size={15} />
        </button>
        <button
          className="wd-iconbtn"
          title="Export PNG"
          onClick={() => {
            render();
            const a = document.createElement("a");
            a.href = canvas.current!.toDataURL();
            a.download = path ? basename(path) : "drawing.png";
            a.click();
          }}
        >
          <Download size={15} />
        </button>
        <div className="mx-2 h-5 w-px bg-line" />
        <button
          className="wd-iconbtn"
          title="Undo"
          disabled={!current?.undo.length}
          onClick={() => undo()}
        >
          <Undo2 size={15} />
        </button>
        <button
          className="wd-iconbtn"
          title="Redo"
          disabled={!current?.redo.length}
          onClick={() => undo(true)}
        >
          <Redo2 size={15} />
        </button>
        <div className="mx-2 h-5 w-px bg-line" />
        {TOOLS.map((t) => (
          <button
            className={`wd-iconbtn ${tool === t.id ? "bg-accent/15 !text-accent" : ""}`}
            key={t.id}
            title={t.label}
            onClick={() => setTool(t.id)}
          >
            <t.icon size={15} />
          </button>
        ))}
        <div className="flex-1" />
        <button
          className="wd-iconbtn"
          title="Toggle layers"
          onClick={() => setPanel(!panel)}
        >
          <Layers size={15} />
        </button>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-4 border-b border-line px-4 py-2">
        <div className="flex gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c}
              title={`Color ${c}`}
              style={{ background: c }}
              className={`size-4 rounded-full border border-black/5 ${c === color ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""}`}
              onClick={() => setColor(c)}
            />
          ))}
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="ml-1 h-4 w-5"
            aria-label="Custom paint color"
          />
        </div>
        <label className="flex items-center gap-2 text-[9px] text-muted">
          Size
          <input
            type="range"
            min="1"
            max="45"
            value={size}
            onChange={(e) => setSize(+e.target.value)}
            className="w-20"
          />
          {size}
        </label>
        <label className="flex items-center gap-1.5 text-[9px] text-muted">
          <input
            type="checkbox"
            checked={filled}
            onChange={(e) => setFilled(e.target.checked)}
          />{" "}
          Fill shapes
        </label>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="min-h-0 min-w-0 flex-1 overflow-auto bg-surface-3/60 p-5">
          <canvas
            ref={canvas}
            width={dimensions.w}
            height={dimensions.h}
            className="touch-none bg-white shadow-xl"
            style={{
              maxWidth: "none",
              cursor: tool === "picker" ? "copy" : "crosshair",
            }}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={() => {
              stroke.current = null;
              if (current)
                current.backing.getContext("2d")!.globalCompositeOperation =
                  "source-over";
            }}
            onPointerCancel={() => {
              stroke.current = null;
            }}
          />
        </div>
        {panel && (
          <aside className="flex w-40 shrink-0 flex-col border-l border-line bg-surface-2 p-3">
            <div className="mb-4 flex items-center justify-between text-[10px] font-semibold">
              Layers{" "}
              <button
                title="Add layer"
                disabled={layers.length >= 8}
                onClick={() => {
                  const l = makeLayer(
                    `Layer ${layers.length + 1}`,
                    dimensions.w,
                    dimensions.h,
                  );
                  setLayers((ls) => [...ls, l]);
                  setActive(l.id);
                  setDirty(true);
                }}
              >
                <Plus size={14} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto">
              {[...layers].reverse().map((l) => (
                <div
                  className={`mb-2 flex items-center gap-1 rounded-lg border p-2 ${active === l.id ? "border-accent/30 bg-accent/10" : "border-line"}`}
                  key={l.id}
                >
                  <button
                    className="mr-1 text-muted"
                    title="Toggle layer visibility"
                    onClick={() => updateLayer(l.id, { visible: !l.visible })}
                  >
                    {l.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                  </button>
                  <button
                    className="min-w-0 flex-1 truncate text-left text-[10px]"
                    onClick={() => setActive(l.id)}
                    onDoubleClick={async () => {
                      const name = await ask.prompt("Layer name", l.name);
                      if (name?.trim()) updateLayer(l.id, { name });
                    }}
                  >
                    {l.name}
                  </button>
                </div>
              ))}
            </div>
            {current && (
              <>
                <label className="my-2 text-[9px] text-muted">
                  Opacity {Math.round(current.opacity * 100)}%
                  <input
                    aria-label="Layer opacity"
                    type="range"
                    min="0"
                    max="1"
                    step=".05"
                    value={current.opacity}
                    className="mt-2 w-full"
                    onChange={(e) =>
                      updateLayer(current.id, { opacity: +e.target.value })
                    }
                  />
                </label>
                <div className="mb-3 flex justify-between">
                  {[-1, 1].map((d) => (
                    <button
                      key={d}
                      className="wd-iconbtn"
                      title={d === 1 ? "Move layer up" : "Move layer down"}
                      onClick={() => {
                        const i = layers.findIndex((l) => l.id === active),
                          j = i + d;
                        if (j < 0 || j >= layers.length) return;
                        const ls = [...layers];
                        [ls[i], ls[j]] = [ls[j], ls[i]];
                        setLayers(ls);
                        setDirty(true);
                      }}
                    >
                      {d === 1 ? (
                        <ArrowUp size={13} />
                      ) : (
                        <ArrowDown size={13} />
                      )}
                    </button>
                  ))}
                  <button
                    className="wd-iconbtn !text-red-400"
                    title="Delete layer"
                    disabled={layers.length <= 1}
                    onClick={() => {
                      const ls = layers.filter((l) => l.id !== active);
                      setLayers(ls);
                      setActive(ls[0].id);
                      setDirty(true);
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </>
            )}
            <button
              className="wd-primary !px-2 !text-[9px]"
              onClick={() => void save(true)}
            >
              <ImageIcon size={12} /> Set as wallpaper
            </button>
          </aside>
        )}
      </div>
      <div className="flex shrink-0 justify-between border-t border-line px-4 py-1.5 text-[9px] text-muted">
        <span>
          {dimensions.w} x {dimensions.h} px
        </span>
        <span>{layers.length} layers · PNG exports include visible layers</span>
      </div>
    </div>
  );
}
