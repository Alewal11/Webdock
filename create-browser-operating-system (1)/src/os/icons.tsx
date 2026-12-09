import {
  File,
  FileCode,
  FileImage,
  FileText,
  FileJson,
  FileType,
  FileVideo,
  FileAudio,
  FileArchive,
  FileSpreadsheet,
  Presentation,
} from "lucide-react";
import { APP_META } from "./appMeta";
import { CRAFT_APPS, GOOGLE_APPS } from "./catalog";
import { cn } from "../utils/cn";
import {
  extname,
  IMAGE_EXT,
  AUDIO_EXT,
  VIDEO_EXT,
  CODE_EXT,
  ARCHIVE_EXT,
  PRESENTATION_EXT,
  SPREADSHEET_EXT,
  WORD_EXT,
} from "./fs";
export function DockMark({
  size = 25,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
    >
      <path
        d="M5 8v16h8V13h6v11h8V8"
        stroke="currentColor"
        strokeWidth="3.3"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M11 8h10"
        stroke="currentColor"
        strokeWidth="3.3"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function AppIcon({
  appId,
  size = 40,
  className,
}: {
  appId: string;
  size?: number;
  className?: string;
}) {
  const m = APP_META[appId];
  if (!m) return null;
  const Icon = m.icon;
  return (
    <div
      className={cn(
        "app-icon relative grid shrink-0 place-items-center overflow-hidden bg-gradient-to-b text-white",
        m.gradient,
        className,
      )}
      style={{ width: size, height: size, borderRadius: size * 0.24 }}
    >
      {appId === "welcome" ? (
        <DockMark size={size * 0.62} />
      ) : appId === "files" ? (
        <svg viewBox="0 0 60 60" width="100%" height="100%">
          <path fill="#b4e2ff" d="M31 0h29v60H26l5-23h-7z" />
          <path
            d="M30 8l-6 28h11l-5 20M10 39q20 14 40-1"
            stroke="#1e4774"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M15 19v7m29-7v7"
            stroke="#183a69"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      ) : appId === "browser" ? (
        <svg viewBox="0 0 60 60" width="100%" height="100%">
          <rect width="60" height="60" fill="#fff" />
          <path d="M30 30L8 12A28 28 0 0 1 55 20H30Z" fill="#ea5b52" />
          <path d="M30 30h25A28 28 0 0 1 23 57Z" fill="#f4c347" />
          <path d="M30 30L23 57A28 28 0 0 1 8 12Z" fill="#5ab578" />
          <circle
            cx="30"
            cy="30"
            r="13"
            fill="#5aa2e7"
            stroke="white"
            strokeWidth="3"
          />
        </svg>
      ) : appId === "artcraft" ? (
        <svg viewBox="0 0 60 60" width="80%" height="80%">
          <path
            d="M30 7l5.5 16.8L53 30l-17.5 6.2L30 53l-5.5-16.8L7 30l17.5-6.2Z"
            fill="white"
          />
          <circle cx="47" cy="11" r="3" fill="#e8d5ff" />
        </svg>
      ) : appId === "notepad" ? (
        <div className="relative text-sky-600">
          <FileText size={size * 0.7} strokeWidth={1.3} />
          <span className="absolute -right-1 top-0 h-[80%] w-[10%] rotate-[28deg] rounded-sm bg-gradient-to-b from-amber-300 to-orange-600" />
        </div>
      ) : (
        <Icon
          size={size * 0.57}
          strokeWidth={appId === "settings" ? 1.6 : 1.9}
        />
      )}
    </div>
  );
}
export function FileIcon({
  name,
  dir,
  size = 40,
}: {
  name: string;
  dir?: boolean;
  size?: number;
}) {
  if (dir)
    return (
      <svg
        width={size * 1.13}
        height={size}
        viewBox="0 0 64 54"
        className="shrink-0 drop-shadow-sm"
      >
        <defs>
          <linearGradient id="folder" x2="0" y2="1">
            <stop stopColor="#8ed5fd" />
            <stop offset="1" stopColor="#51a9e9" />
          </linearGradient>
        </defs>
        <path
          d="M3 10a5 5 0 0 1 5-5h17l6 6h25a5 5 0 0 1 5 5v31a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"
          fill="#4d9ed8"
        />
        <rect x="3" y="16" width="58" height="35" rx="4" fill="url(#folder)" />
        <path d="M6 17h52" stroke="#c8ecff" strokeOpacity=".7" />
      </svg>
    );
  const ext = extname(name);
  let Icon = File;
  let color = "text-slate-400";
  let label = "";

  if (IMAGE_EXT.includes(ext)) {
    Icon = FileImage;
    color = "text-fuchsia-400";
    label = "IMG";
  } else if (AUDIO_EXT.includes(ext)) {
    Icon = FileAudio;
    color = "text-rose-400";
    label = "AUD";
  } else if (VIDEO_EXT.includes(ext)) {
    Icon = FileVideo;
    color = "text-orange-400";
    label = "VID";
  } else if (ext === "pdf") {
    Icon = FileType;
    color = "text-red-500";
    label = "PDF";
  } else if (ARCHIVE_EXT.includes(ext)) {
    Icon = FileArchive;
    color = "text-amber-400";
    label = "ZIP";
  } else if (PRESENTATION_EXT.includes(ext)) {
    Icon = Presentation;
    color = "text-orange-500";
    label = "PPT";
  } else if (SPREADSHEET_EXT.includes(ext)) {
    Icon = FileSpreadsheet;
    color = "text-green-500";
    label = "XLS";
  } else if (WORD_EXT.includes(ext)) {
    Icon = FileType;
    color = "text-blue-500";
    label = "DOC";
  } else if (CODE_EXT.includes(ext)) {
    Icon = FileCode;
    color = "text-emerald-400";
    label = "SRC";
  } else if (ext === "json") {
    Icon = FileJson;
    color = "text-teal-300";
    label = "JSON";
  } else if (
    [
      "md",
      "txt",
      "log",
      "csv",
      "xml",
      "ini",
      "conf",
      "env",
      "rtf",
      "toml",
      "yaml",
      "yml",
    ].includes(ext)
  ) {
    Icon = FileText;
    color = "text-slate-300";
    label = "TXT";
  }

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <Icon size={size} className={color} strokeWidth={1.3} />
      {label && (
        <span className="absolute bottom-0.5 right-0 rounded-[3px] bg-black/50 px-0.5 text-[7px] font-bold tracking-tight text-white/90">
          {label}
        </span>
      )}
    </div>
  );
}
export function EntryIcon({
  name,
  dir,
  content,
  size = 44,
}: {
  name: string;
  dir: boolean;
  content?: string;
  size?: number;
}) {
  if (!dir && content?.startsWith("craft:")) {
    const app = CRAFT_APPS.find((a) => a.id === content.slice(6));
    if (app)
      return (
        <div
          className="grid shrink-0 place-items-center rounded-lg font-semibold"
          style={{
            width: size,
            height: size,
            color: app.color,
            background: `${app.color}18`,
            fontSize: size * 0.37,
          }}
        >
          {app.short}
        </div>
      );
  }
  if (!dir && content?.startsWith("google:")) {
    const app = GOOGLE_APPS.find((a) => a.id === content.slice(7));
    if (app)
      return (
        <div
          className="grid shrink-0 place-items-center rounded-lg bg-white font-semibold shadow-sm"
          style={{
            width: size,
            height: size,
            color: app.color,
            fontSize: size * 0.4,
          }}
        >
          {app.letter}
        </div>
      );
  }
  return !dir && content?.startsWith("app:") ? (
    <AppIcon appId={content.slice(4).trim()} size={size} />
  ) : (
    <FileIcon name={name} dir={dir} size={size} />
  );
}
export function Logo({ size = 64 }: { size?: number }) {
  return <AppIcon appId="welcome" size={size} />;
}
