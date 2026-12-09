import { ask, openApp } from "./store";
import { popup } from "./persist";

export const CRAFT_APPS = [
  {
    id: "photocraft",
    name: "PhotoCraft",
    short: "Ph",
    desc: "Image editing, beautifully open.",
    category: "Creative",
    color: "#657afa",
    web: true,
  },
  {
    id: "vectorcraft",
    name: "VectorCraft",
    short: "Vc",
    desc: "Bring every vector to life.",
    category: "Creative",
    color: "#ed9f3e",
    web: true,
  },
  {
    id: "lightcraft",
    name: "LightCraft",
    short: "Lc",
    desc: "Your photos, in their best light.",
    category: "Creative",
    color: "#58b6c4",
    web: true,
  },
  {
    id: "designcraft",
    name: "DesignCraft",
    short: "Dc",
    desc: "Thoughtful layouts and publishing.",
    category: "Creative",
    color: "#e075a5",
    web: true,
  },
  {
    id: "figcraft",
    name: "FigCraft",
    short: "Fg",
    desc: "Interfaces worth imagining.",
    category: "Creative",
    color: "#9e72df",
    web: true,
  },
  {
    id: "pdfcraft",
    name: "PdfCraft",
    short: "Pd",
    desc: "A better home for your PDFs.",
    category: "Creative",
    color: "#df6a64",
    web: true,
  },
  {
    id: "filmcraft",
    name: "FilmCraft",
    short: "Fi",
    desc: "Your next story starts here.",
    category: "3D & Motion",
    color: "#9b79dc",
    web: false,
  },
  {
    id: "effectcraft",
    name: "EffectCraft",
    short: "Ef",
    desc: "Put your ideas in motion.",
    category: "3D & Motion",
    color: "#9986ef",
    web: true,
  },
  {
    id: "anicraft",
    name: "AniCraft",
    short: "An",
    desc: "A little animation. A lot of life.",
    category: "3D & Motion",
    color: "#e18c58",
    web: true,
    selfHosted: true,
  },
  {
    id: "texturecraft",
    name: "TextureCraft",
    short: "Tx",
    desc: "Give your 3D world a surface.",
    category: "3D & Motion",
    color: "#75ab66",
    web: true,
    selfHosted: true,
  },
  {
    id: "materialcraft",
    name: "MaterialCraft",
    short: "Mt",
    desc: "Build materials, node by node.",
    category: "3D & Motion",
    color: "#a2b15c",
    web: true,
    selfHosted: true,
  },
  {
    id: "soundcraft",
    name: "SoundCraft",
    short: "Sc",
    desc: "Make something worth hearing.",
    category: "3D & Motion",
    color: "#68b8a0",
    web: true,
  },
  {
    id: "wordcraft",
    name: "WordCraft",
    short: "Wo",
    desc: "Room for your next great draft.",
    category: "Office & CAD",
    color: "#619ae0",
    web: true,
  },
  {
    id: "gridcraft",
    name: "GridCraft",
    short: "Gr",
    desc: "Make sense of the numbers.",
    category: "Office & CAD",
    color: "#57a984",
    web: true,
  },
  {
    id: "deckcraft",
    name: "DeckCraft",
    short: "De",
    desc: "Present your point of view.",
    category: "Office & CAD",
    color: "#d8885a",
    web: true,
  },
  {
    id: "cadcraft",
    name: "CADCraft",
    short: "Ca",
    desc: "Precision for your next project.",
    category: "Office & CAD",
    color: "#df777e",
    web: true,
  },
  {
    id: "craft-anything",
    name: "Craft Anything",
    short: "Ca",
    desc: "Explore software. Create your own.",
    category: "Office & CAD",
    color: "#8585da",
    web: true,
    selfHosted: true,
  },
];

export interface GoogleAppItem {
  id: string;
  name: string;
  url: string;
  embedUrl?: string;
  color: string;
  letter: string;
  desc: string;
}

export const GOOGLE_APPS: GoogleAppItem[] = [
  {
    id: "gmail",
    name: "Gmail",
    url: "https://mail.google.com/",
    embedUrl: "https://mail.google.com/mail/u/0/",
    color: "#e75a51",
    letter: "M",
    desc: "Email & compose workspace inside Web Dock.",
  },
  {
    id: "drive",
    name: "Google Drive",
    url: "https://drive.google.com/",
    embedUrl: "https://drive.google.com/drive/my-drive",
    color: "#f5bc43",
    letter: "D",
    desc: "Cloud files & embedded folder preview.",
  },
  {
    id: "docs",
    name: "Google Docs",
    url: "https://docs.google.com/document/",
    embedUrl: "https://docs.google.com/document/u/0/",
    color: "#4e89e8",
    letter: "D",
    desc: "Write, preview & embed Google Docs in Web Dock.",
  },
  {
    id: "sheets",
    name: "Google Sheets",
    url: "https://docs.google.com/spreadsheets/",
    embedUrl: "https://docs.google.com/spreadsheets/u/0/",
    color: "#48a271",
    letter: "S",
    desc: "Spreadsheets, live tables & sheet embeds.",
  },
  {
    id: "slides",
    name: "Google Slides",
    url: "https://docs.google.com/presentation/",
    embedUrl: "https://docs.google.com/presentation/u/0/",
    color: "#ecb238",
    letter: "S",
    desc: "Presentations & embedded slide decks.",
  },
  {
    id: "gcalendar",
    name: "Google Calendar",
    url: "https://calendar.google.com/",
    embedUrl: "https://calendar.google.com/calendar/embed",
    color: "#5586e4",
    letter: "31",
    desc: "Schedule & embedded Google Calendar view.",
  },
  {
    id: "keep",
    name: "Google Keep",
    url: "https://keep.google.com/",
    embedUrl: "https://keep.google.com/",
    color: "#e6b536",
    letter: "K",
    desc: "Notes, checklists & quick capture in Web Dock.",
  },
  {
    id: "meet",
    name: "Google Meet",
    url: "https://meet.google.com/",
    embedUrl: "https://meet.google.com/",
    color: "#49a880",
    letter: "M",
    desc: "Video meetings & room launcher.",
  },
  {
    id: "youtube",
    name: "YouTube",
    url: "https://www.youtube.com/",
    embedUrl: "https://www.youtube-nocookie.com/embed/jfKfPfyJRdk",
    color: "#ed5555",
    letter: "Y",
    desc: "Watch & search YouTube videos right in Web Dock.",
  },
  {
    id: "gmaps",
    name: "Google Maps",
    url: "https://www.google.com/maps",
    embedUrl:
      "https://maps.google.com/maps?q=San+Francisco&t=&z=12&ie=UTF8&iwloc=&output=embed",
    color: "#34a853",
    letter: "G",
    desc: "Interactive embedded maps & location search.",
  },
];

export interface StoreWebApp {
  id: string;
  name: string;
  short: string;
  desc: string;
  category: "Productivity" | "Developer" | "Design" | "Games" | "Media";
  url: string;
  color: string;
}

export const STORE_WEB_APPS: StoreWebApp[] = [
  {
    id: "excalidraw",
    name: "Excalidraw",
    short: "Ex",
    desc: "Virtual hand-drawn whiteboard and diagrams.",
    category: "Design",
    url: "https://excalidraw.com/",
    color: "#6965db",
  },
  {
    id: "photopea",
    name: "Photopea",
    short: "Ps",
    desc: "Advanced PSD, XCF, Sketch & raster image studio.",
    category: "Design",
    url: "https://www.photopea.com/",
    color: "#18a497",
  },
  {
    id: "drawio",
    name: "Diagrams.net",
    short: "Dr",
    desc: "Flowcharts, architecture diagrams & mindmaps.",
    category: "Productivity",
    url: "https://app.diagrams.net/?src=about",
    color: "#f08705",
  },
  {
    id: "desmos",
    name: "Desmos Graphing",
    short: "De",
    desc: "Interactive graphing & scientific plotter.",
    category: "Developer",
    url: "https://www.desmos.com/calculator",
    color: "#2f7d32",
  },
  {
    id: "wikipedia",
    name: "Wikipedia",
    short: "W",
    desc: "The free encyclopedia, embedded inside Web Dock.",
    category: "Productivity",
    url: "https://en.m.wikipedia.org/wiki/Main_Page",
    color: "#4b5563",
  },
  {
    id: "openstreetmap",
    name: "OpenStreetMap",
    short: "Os",
    desc: "World map viewer inside your desktop.",
    category: "Productivity",
    url: "https://www.openstreetmap.org/export/embed.html?bbox=-0.18%2C51.48%2C-0.02%2C51.54&layer=mapnik",
    color: "#3b82f6",
  },
  {
    id: "archive",
    name: "Internet Archive",
    short: "Ia",
    desc: "Digital library of books, software, audio & web.",
    category: "Media",
    url: "https://archive.org/",
    color: "#52525b",
  },
  {
    id: "2048-web",
    name: "2048 Arcade",
    short: "20",
    desc: "Classic number puzzle game in a window.",
    category: "Games",
    url: "https://play2048.co/",
    color: "#eab308",
  },
];

/**
 * Prompts the user before opening an external browser window/popup,
 * ensuring Google apps and web apps stay inside Web Dock unless confirmed.
 */
export async function promptExternalPopup(url: string, title = "this app") {
  const ok = await ask.confirm(
    `Open ${title} outside Web Dock?`,
    `By default, apps run inside Web Dock windows. Would you like to open ${title} (${url}) in a separate OS browser window?`,
    "Open External Window",
  );
  if (ok) {
    popup(url);
  }
  return ok;
}

/**
 * Opens any Google App inside a native Web Dock window by default.
 */
export function launchGoogleApp(id: string) {
  const g = GOOGLE_APPS.find((x) => x.id === id);
  if (!g) return;
  openApp("webapp", {
    title: g.name,
    url: g.embedUrl || g.url,
    externalUrl: g.url,
    googleId: g.id,
    color: g.color,
  });
}

/**
 * Opens any Store Web App inside a native Web Dock window by default.
 */
export function launchStoreWebApp(app: {
  id: string;
  name: string;
  url: string;
  color?: string;
}) {
  openApp("webapp", {
    title: app.name,
    url: app.url,
    externalUrl: app.url,
    storeAppId: app.id,
    color: app.color,
  });
}
