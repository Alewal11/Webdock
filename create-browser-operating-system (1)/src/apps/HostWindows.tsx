import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Laptop,
  Monitor,
  PictureInPicture2,
  Plus,
  RefreshCw,
  SquarePower,
  Video,
} from "lucide-react";
import { ask, notify, openApp, setSettings, setWindowTitle, type AppProps } from "../os/store";
import { HOME, uniqueName, writeFile } from "../os/fs";
import { useAppCommands } from "../os/appCommands";

export default function HostWindows({ winId }: AppProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false);
  const [label, setLabel] = useState("PC / Mac Window Bridge");
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setWindowTitle(
      winId,
      active ? `${label} — PC / Mac Window` : "PC / Mac Windows",
    );
  }, [winId, active, label]);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setActive(false);
    setLabel("PC / Mac Window Bridge");
  };

  useEffect(() => () => stopStream(), []);

  useAppCommands(winId, "hostwindows", (cmd) => {
    if (cmd === "connect") void connectHostWindow();
    else if (cmd === "snapshot") captureSnapshot(false);
  });

  const connectHostWindow = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setErrorMsg(
        "Your current browser context does not expose navigator.mediaDevices.getDisplayMedia. Open Web Dock in Chrome, Edge, Safari, or Firefox to stream open PC/Mac windows.",
      );
      return;
    }
    try {
      stopStream();
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: "always" } as any,
        audio: true,
      });
      streamRef.current = stream;
      const videoTrack = stream.getVideoTracks()[0];
      const trackLabel = videoTrack?.label || "Host PC / Mac Window";
      setLabel(trackLabel);
      setActive(true);

      videoTrack?.addEventListener("ended", () => {
        stopStream();
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      notify(
        "Connected PC / Mac Window",
        `Streaming "${trackLabel}" live inside Web Dock.`,
        "hostwindows",
      );
    } catch (err: any) {
      if (err?.name !== "NotAllowedError" && err?.name !== "AbortError") {
        setErrorMsg(err?.message || "Could not capture PC/Mac window.");
      }
    }
  };

  const captureSnapshot = (asWallpaper = false) => {
    const v = videoRef.current;
    if (!v || !active || !v.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/png");
    const name = uniqueName(`${HOME}/Pictures`, "PC-Mac-Window-Snapshot.png");
    const path = `${HOME}/Pictures/${name}`;
    try {
      writeFile(path, dataUrl);
      if (asWallpaper) {
        setSettings({ wallpaper: `file:${path}` });
      }
      notify(
        asWallpaper
          ? "Set PC/Mac Window Snapshot as Wallpaper"
          : "Saved Snapshot to Pictures",
        `${name} saved in ${HOME}/Pictures.`,
        "files",
      );
    } catch (e) {
      void ask.alert("Could not save snapshot", (e as Error).message);
    }
  };

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface-2 px-4 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            className={`size-2 rounded-full ${active ? "animate-pulse bg-emerald-500" : "bg-muted"}`}
          />
          <span className="truncate text-[12px] font-semibold text-fg">
            {active ? label : "No PC / Mac window connected"}
          </span>
          {active && dims.w > 0 && (
            <span className="text-[10px] tabular-nums text-muted">
              {dims.w} × {dims.h}
            </span>
          )}
        </div>

        <button className="wd-primary !py-1.5" onClick={() => void connectHostWindow()}>
          <RefreshCw size={12} />{" "}
          {active ? "Switch PC / Mac Window" : "Select PC / Mac Window"}
        </button>

        <button
          className="wd-secondary !py-1.5"
          onClick={() => openApp("hostwindows")}
          title="Open another window slot to view multiple PC/Mac windows at once"
        >
          <Plus size={12} /> New Window Slot
        </button>

        {active && (
          <>
            <button
              className="wd-secondary !py-1.5"
              onClick={() => captureSnapshot(false)}
              title="Save PNG screenshot to Web Dock Pictures"
            >
              <Camera size={12} /> Snapshot
            </button>
            <button
              className="wd-iconbtn"
              title="Picture-in-Picture"
              onClick={() => {
                if (videoRef.current && (videoRef.current as any).requestPictureInPicture) {
                  void (videoRef.current as any).requestPictureInPicture();
                }
              }}
            >
              <PictureInPicture2 size={14} />
            </button>
            <button
              className="wd-iconbtn !text-red-500"
              title="Disconnect stream"
              onClick={stopStream}
            >
              <SquarePower size={14} />
            </button>
          </>
        )}
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#12131a]">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onLoadedMetadata={() => {
            if (videoRef.current) {
              setDims({
                w: videoRef.current.videoWidth,
                h: videoRef.current.videoHeight,
              });
            }
          }}
          className={`max-h-full max-w-full object-contain ${active ? "block" : "hidden"}`}
        />

        {!active && (
          <div className="max-w-lg p-8 text-center text-white">
            <div className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl bg-accent/20 text-accent ring-1 ring-white/15">
              <Monitor size={34} />
            </div>
            <h2 className="text-2xl font-semibold tracking-tight">
              Show Your PC or Mac Windows in Web Dock
            </h2>
            <p className="mt-2 text-[12px] leading-relaxed text-white/70">
              Click below to pick any application window, full monitor, or browser tab currently open on your Windows PC or Mac. It will stream live inside this draggable, snappable Web Dock window.
            </p>
            {errorMsg && (
              <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-[11px] text-amber-200">
                {errorMsg}
              </div>
            )}
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                className="wd-primary !px-5 !py-2.5 !text-[12px]"
                onClick={() => void connectHostWindow()}
              >
                <Video size={15} /> Connect Open PC / Mac Window
              </button>
              <button
                className="wd-secondary !border-white/20 !bg-white/10 !px-4 !py-2.5 !text-[12px] !text-white hover:!bg-white/15"
                onClick={() => openApp("files", { path: "/mnt/host" })}
              >
                <Laptop size={14} /> Browse Computer Files
              </button>
            </div>
            <p className="mt-6 text-[10px] leading-relaxed text-white/45">
              Tip: Click “+ New Window Slot” in the toolbar to bring multiple open PC or Mac windows into Web Dock at the same time and arrange them with Snap Layouts or Mission Control.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
