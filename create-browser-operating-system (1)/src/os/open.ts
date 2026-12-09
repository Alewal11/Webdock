import { addRecent, ask, openApp, notify } from "./store";
import {
  extname,
  getNode,
  IMAGE_EXT,
  AUDIO_EXT,
  VIDEO_EXT,
  PDF_EXT,
  PRESENTATION_EXT,
  SPREADSHEET_EXT,
  WORD_EXT,
  CODE_EXT,
  basename,
  getFileLabel,
} from "./fs";
import { APP_META } from "./appMeta";
import { launchCraft } from "../apps/ArtCraft";
import { launchGoogleApp, launchStoreWebApp, STORE_WEB_APPS } from "./catalog";

/** Open any path with the most appropriate application. */
export function openPath(path: string) {
  const node = getNode(path);
  if (!node) {
    void ask.alert("Not found", `"${basename(path)}" no longer exists.`);
    return;
  }
  if (node.type === "dir") {
    openApp("files", { path });
    return;
  }
  const ext = extname(path);
  if (ext === "app") {
    if (node.content.startsWith("craft:")) {
      launchCraft(node.content.slice(6));
      return;
    }
    if (node.content.startsWith("google:")) {
      launchGoogleApp(node.content.slice(7).trim());
      return;
    }
    if (node.content.startsWith("web:")) {
      try {
        const parsed = JSON.parse(node.content.slice(4));
        launchStoreWebApp(parsed);
      } catch {
        const id = node.content.slice(4).trim();
        const found = STORE_WEB_APPS.find((x) => x.id === id);
        if (found) launchStoreWebApp(found);
      }
      return;
    }
    const id = node.content.replace("app:", "").trim();
    if (APP_META[id]) openApp(id);
    return;
  }
  addRecent(path);

  // Images & Picture Preview
  if (IMAGE_EXT.includes(ext)) openApp("viewer", { path });
  // Web Pages & Interactive HTML
  else if (ext === "html" || ext === "htm")
    openApp("browser", { url: `file://${path}`, nonce: Date.now() });
  // Audio, Music & Podcasts
  else if (AUDIO_EXT.includes(ext)) openApp("music", { path });
  // Video, MP4, WebM & Movie Clips
  else if (VIDEO_EXT.includes(ext)) openApp("viewer", { path, video: true });
  // PDF Documents
  else if (PDF_EXT.includes(ext)) openApp("notepad", { path });
  // Office & Document formats
  else if (
    [...PRESENTATION_EXT, ...SPREADSHEET_EXT, ...WORD_EXT].includes(ext)
  ) {
    const type = getFileLabel(ext);
    openApp("webapp", {
      title: `WordCraft`,
      url: "https://getartcraft.com/apps/wordcraft",
      externalUrl: "https://getartcraft.com/apps/wordcraft",
      craft: "wordcraft",
      path,
      docType: type,
    });
    notify(
      `Opening ${type}`,
      `${basename(path)} handled by ArtCraft ${ext.toUpperCase()} tools.`,
      "artcraft",
    );
  }
  // Code, Scripts & Source Code
  else if (["sh", "bash", "zsh", "cmd", "bat", "ps1"].includes(ext)) {
    openApp("terminal", { command: `sh ${path}` });
  }
  else if (CODE_EXT.includes(ext)) openApp("notepad", { path, code: true });
  // Everything else opens in TextEdit as Text
  else openApp("notepad", { path });
}
