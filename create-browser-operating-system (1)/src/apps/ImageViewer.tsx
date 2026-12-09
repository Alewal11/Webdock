import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileCode,
  FileText,
  Maximize,
  Monitor,
  Video,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  notify,
  setSettings,
  setWindowTitle,
  type AppProps,
} from "../os/store";
import {
  basename,
  dirname,
  extname,
  fileToImageSrc,
  getNode,
  IMAGE_EXT,
  VIDEO_EXT,
  AUDIO_EXT,
  CODE_EXT,
  PDF_EXT,
  ARCHIVE_EXT,
  WORD_EXT,
  SPREADSHEET_EXT,
  PRESENTATION_EXT,
  listDir,
  useFS,
} from "../os/fs";
import { openApp } from "../os/store";
import { downloadText } from "../os/persist";

export default function ImageViewer({ winId, props }: AppProps) {
  useFS();
  const [path, setPath] = useState<string | null>(props.path ?? null);
  const [zoom, setZoom] = useState(1);

  const node = path ? getNode(path) : null;
  const ext = path ? extname(path) : "";
  const isVideo = VIDEO_EXT.includes(ext);
  const isAudio = AUDIO_EXT.includes(ext);
  const isCode = CODE_EXT.includes(ext);
  const isPdf = PDF_EXT.includes(ext);
  const isDoc = [
    ...WORD_EXT,
    ...SPREADSHEET_EXT,
    ...PRESENTATION_EXT,
    ...ARCHIVE_EXT,
  ].includes(ext);

  const siblings = path
    ? listDir(dirname(path)).filter(
        (e) =>
          e.node.type === "file" &&
          (IMAGE_EXT.includes(extname(e.name)) ||
            VIDEO_EXT.includes(extname(e.name)) ||
            AUDIO_EXT.includes(extname(e.name))),
      )
    : [];
  const idx = siblings.findIndex((s) => s.path === path);

  useEffect(() => {
    setWindowTitle(
      winId,
      `${path ? basename(path) : isVideo ? "Video Player" : "Preview"} — ${
        isVideo ? "Video Player" : "Preview"
      }`,
    );
  }, [winId, path, isVideo]);

  useEffect(() => {
    if (props.path) {
      setPath(props.path);
      setZoom(1);
    }
  }, [props.path]);

  const step = (d: number) => {
    if (!siblings.length) return;
    setPath(siblings[(idx + d + siblings.length) % siblings.length].path);
    setZoom(1);
  };

  const btn =
    "grid size-8 place-items-center rounded-md text-fg transition-colors hover:bg-white/10 disabled:opacity-30";

  const rawContent = node?.type === "file" ? node.content : "";
  const mediaSrc = rawContent.startsWith("data:") ? rawContent : null;

  return (
    <div
      className="flex h-full flex-col bg-neutral-950 text-white outline-none"
      tabIndex={0}
      autoFocus
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(1);
        else if (e.key === "ArrowLeft") step(-1);
        else if (e.key === "+" || e.key === "=")
          setZoom((z) => Math.min(6, z * 1.25));
        else if (e.key === "-") setZoom((z) => Math.max(0.25, z / 1.25));
        else if (e.key === "0") setZoom(1);
      }}
    >
      <div className="flex shrink-0 items-center gap-1 border-b border-white/10 bg-neutral-900 px-2 py-1.5">
        <button
          className={btn}
          onClick={() => step(-1)}
          disabled={siblings.length < 2}
          title="Previous (←)"
        >
          <ChevronLeft size={17} />
        </button>
        <button
          className={btn}
          onClick={() => step(1)}
          disabled={siblings.length < 2}
          title="Next (→)"
        >
          <ChevronRight size={17} />
        </button>
        <div className="mx-2 min-w-0 flex-1 truncate text-[13px] text-white/80">
          {path ? basename(path) : isVideo ? "Video Player" : "Preview"}{" "}
          {siblings.length > 1 && (
            <span className="text-white/40">
              ({idx + 1} of {siblings.length})
            </span>
          )}
        </div>

        {isVideo ? (
          <span className="flex items-center gap-1.5 text-[11px] text-white/60">
            <Video size={14} className="text-orange-400" /> MP4 / WebM Player
          </span>
        ) : (
          <>
            <button
              className={btn}
              onClick={() => setZoom((z) => Math.max(0.25, z / 1.25))}
              title="Zoom out (-)"
            >
              <ZoomOut size={16} />
            </button>
            <span className="w-10 text-center text-xs tabular-nums text-white/60">
              {Math.round(zoom * 100)}%
            </span>
            <button
              className={btn}
              onClick={() => setZoom((z) => Math.min(6, z * 1.25))}
              title="Zoom in (+)"
            >
              <ZoomIn size={16} />
            </button>
            <button
              className={btn}
              onClick={() => setZoom(1)}
              title="Fit to window (0)"
            >
              <Maximize size={15} />
            </button>
          </>
        )}

        <div className="mx-1 h-5 w-px bg-white/10" />
        <button
          className={btn}
          disabled={!path || !IMAGE_EXT.includes(ext)}
          title="Set as wallpaper"
          onClick={() => {
            if (path && IMAGE_EXT.includes(ext)) {
              setSettings({ wallpaper: "file:" + path });
              notify("Wallpaper updated", basename(path), "settings");
            }
          }}
        >
          <Monitor size={16} />
        </button>
        <button
          className={btn}
          disabled={!path}
          title="Download file"
          onClick={() => {
            if (path) {
              if (rawContent.startsWith("data:")) {
                const a = document.createElement("a");
                a.href = rawContent;
                a.download = basename(path);
                a.click();
              } else {
                downloadText(basename(path), rawContent);
              }
              notify(
                "Downloaded",
                `${basename(path)} exported from Preview.`,
                "files",
              );
            }
          }}
        >
          <FileText size={15} />
        </button>
      </div>

      <div
        className="grid min-h-0 flex-1 place-items-center overflow-auto bg-[conic-gradient(#171717_25%,#1f1f1f_0_50%,#171717_0_75%,#1f1f1f_0)] [background-size:24px_24px] p-4"
        onWheel={(e) => {
          if (e.ctrlKey)
            setZoom((z) =>
              Math.min(6, Math.max(0.25, z * (e.deltaY < 0 ? 1.1 : 0.9))),
            );
        }}
      >
        {isVideo && mediaSrc ? (
          <video
            src={mediaSrc}
            controls
            autoPlay
            className="max-h-full max-w-full rounded-xl shadow-2xl"
            style={{ transform: `scale(${zoom})` }}
          />
        ) : isAudio && mediaSrc ? (
          <div className="flex flex-col items-center gap-4 rounded-2xl bg-neutral-900 p-10 shadow-2xl">
            <AudioLines size={48} className="text-pink-500" />
            <h2 className="text-lg font-semibold">{basename(path || "")}</h2>
            <audio src={mediaSrc} controls autoPlay className="w-72" />
          </div>
        ) : isCode ? (
          <pre className="w-full max-w-3xl overflow-auto rounded-xl border border-white/10 bg-black p-6 font-mono text-[12px] leading-relaxed text-green-300">
            {rawContent}
          </pre>
        ) : isPdf ? (
          <div className="flex flex-col items-center gap-4 rounded-2xl bg-white p-8 text-center text-slate-800 shadow-2xl">
            <FileText size={54} className="text-red-500" />
            <h2 className="text-base font-semibold">{basename(path || "")}</h2>
            <p className="max-w-xs text-[11px] leading-relaxed text-slate-600">
              PDF documents are rendered or opened via browser PDF viewer /
              PdfCraft.
            </p>
            <a
              href={rawContent.startsWith("data:") ? rawContent : "#"}
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-red-500 px-4 py-1.5 text-xs font-medium text-white"
            >
              Open PDF in New Tab
            </a>
          </div>
        ) : isDoc ? (
          <div className="flex flex-col items-center gap-4 rounded-2xl bg-neutral-900 p-8 text-center shadow-2xl">
            <div className="grid size-14 place-items-center rounded-xl bg-blue-500/20 text-blue-400">
              <FileCode size={28} />
            </div>
            <h2 className="text-base font-semibold">{basename(path || "")}</h2>
            <p className="max-w-sm text-[11px] leading-relaxed text-white/60">
              Microsoft Office file ({ext.toUpperCase()}). Web Dock routes
              Office / Document formats through ArtCraft WordCraft, GridCraft,
              or DeckCraft.
            </p>
            <button
              className="rounded-full bg-accent px-4 py-1.5 text-xs font-medium text-white"
              onClick={() => openApp("artcraft")}
            >
              Open ArtCraft Suite
            </button>
          </div>
        ) : node?.type === "file" && IMAGE_EXT.includes(ext) ? (
          <img
            src={fileToImageSrc(rawContent)}
            alt={path ? basename(path) : ""}
            draggable={false}
            className="rounded shadow-2xl"
            style={
              zoom === 1
                ? { maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }
                : { width: `${zoom * 100}%`, maxWidth: "none", height: "auto" }
            }
          />
        ) : (
          <div className="flex flex-col items-center gap-3 text-sm text-white/50">
            <FileText size={42} />
            <p>This file type is not a direct image, video, or media file.</p>
            <p className="max-w-xs text-center text-[10px] text-white/35">
              Open it in TextEdit, Chrome, or the App Suite.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function AudioLines(props: { size: number; className?: string }) {
  return <Music2Icon {...props} />;
}
function Music2Icon(props: { size: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={props.size}
      height={props.size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={props.className}
    >
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}
