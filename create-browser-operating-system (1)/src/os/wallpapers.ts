import { fileToImageSrc, getNode } from "./fs";
import { SONOMA } from "./backgroundAsset";
export interface Wallpaper {
  id: string;
  name: string;
  css: string;
  dark: boolean;
}
export const WALLPAPERS: Wallpaper[] = [
  {
    id: "sonoma",
    name: "Sonoma Flow",
    dark: true,
    css: `center / cover url("${SONOMA}")`,
  },
  {
    id: "sequoia",
    name: "Sequoia",
    dark: true,
    css: "radial-gradient(ellipse at 85% 110%,#fbba91 0,transparent 54%), repeating-conic-gradient(from 30deg at 10% 110%,#f8a27f 0deg,#b85366 18deg,#502c58 27deg,#33345b 45deg,#e9a087 60deg)",
  },
  {
    id: "bloom",
    name: "Bloom",
    dark: true,
    css: "repeating-conic-gradient(from 30deg at 50% 65%,#0f2363 0deg,#6b89ed 12deg,#2e4eaf 22deg,#111c52 30deg)",
  },
  {
    id: "dusk",
    name: "Desert Dusk",
    dark: false,
    css: "radial-gradient(ellipse at 80% 110%,#dd9e81 0,transparent 60%),linear-gradient(155deg,#483957,#9d7188 50%,#efb79a)",
  },
  {
    id: "aurora",
    name: "Aurora",
    dark: true,
    css: "radial-gradient(ellipse at 0 100%,#3a9c9b,transparent 60%),radial-gradient(at 100% 0,#9382e3,transparent 60%),#171e49",
  },
  {
    id: "ocean",
    name: "Pacific",
    dark: true,
    css: "radial-gradient(at 90% 10%,#87d6d1,transparent 60%),linear-gradient(30deg,#172c5a,#38778f)",
  },
  {
    id: "forest",
    name: "Evergreen",
    dark: true,
    css: "radial-gradient(ellipse at 20% 100%,#a0ba7b,transparent 60%),linear-gradient(135deg,#102e2c,#548d7c)",
  },
  {
    id: "lavender",
    name: "Lavender",
    dark: false,
    css: "radial-gradient(at 20% 0,#e9cfe6,transparent 60%),linear-gradient(135deg,#c1b4d8,#817eaf)",
  },
  {
    id: "sunset",
    name: "Golden Hour",
    dark: false,
    css: "radial-gradient(ellipse at 50% 110%,#f9de9c,transparent 60%),linear-gradient(160deg,#7b546e,#f39b7a)",
  },
  {
    id: "midnight",
    name: "Midnight",
    dark: true,
    css: "radial-gradient(ellipse at 80% 110%,#3c3973,transparent 65%),#101825",
  },
  {
    id: "rose",
    name: "Rose Quartz",
    dark: false,
    css: "radial-gradient(at 90% 20%,#fce5d9,transparent 70%),linear-gradient(140deg,#9e718a,#efb6b1)",
  },
  {
    id: "graphite",
    name: "Graphite",
    dark: true,
    css: "radial-gradient(at 30% 0,#676771,transparent 70%),#202128",
  },
  {
    id: "glacier",
    name: "Glacier",
    dark: false,
    css: "linear-gradient(145deg,#bdccdc,#e4efee 50%,#8daaba)",
  },
  {
    id: "tangerine",
    name: "Tangerine",
    dark: false,
    css: "radial-gradient(at 90% 10%,#ffe3a3,transparent 65%),linear-gradient(30deg,#bc5257,#f7a365)",
  },
];
export function resolveWallpaper(id: string): string {
  if (id.startsWith("file:")) {
    const n = getNode(id.slice(5));
    if (n?.type === "file")
      return `center / cover url("${fileToImageSrc(n.content)}")`;
  }
  if (id.startsWith("url:"))
    return `center / cover url(${JSON.stringify(id.slice(4))})`;
  if (id.startsWith("solid:")) return id.slice(6);
  return WALLPAPERS.find((w) => w.id === id)?.css ?? WALLPAPERS[0].css;
}
