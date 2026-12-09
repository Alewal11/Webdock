import { createStore, useSelector } from "./createStore";
import {
  exists,
  extname,
  IMAGE_EXT,
  isDir,
  join,
  mkdir,
  remove,
  writeFile,
} from "./fs";
import { notify } from "./store";

export const HOST_MOUNT = "/mnt/host";

export interface MountedFolderInfo {
  name: string;
  mountPath: string;
  mode: "readwrite" | "readonly" | "imported";
  fileCount: number;
  lastSynced: number;
  hasLiveHandle: boolean;
}

interface HostFSState {
  mounts: MountedFolderInfo[];
  syncing: boolean;
  savedHandleName: string | null;
}

export const hostFSStore = createStore<HostFSState>({
  mounts: [],
  syncing: false,
  savedHandleName: null,
});

export const useHostFS = <T,>(sel: (s: HostFSState) => T): T =>
  useSelector(hostFSStore, sel);

// Live handles mapped by virtual path
const dirHandles = new Map<string, any>();
const fileHandles = new Map<string, any>();
let suppressSyncBack = false;

const TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "markdown",
  "js",
  "jsx",
  "ts",
  "tsx",
  "json",
  "html",
  "htm",
  "css",
  "scss",
  "py",
  "sh",
  "bash",
  "zsh",
  "yml",
  "yaml",
  "xml",
  "csv",
  "log",
  "ini",
  "conf",
  "env",
  "rs",
  "go",
  "c",
  "cpp",
  "h",
  "java",
  "sql",
  "svg",
]);

/* ---------- IndexedDB persistence for DirectoryHandle ---------- */
const DB_NAME = "webdock_host_fs_db";
const STORE_NAME = "handles";

function openHandleDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveDirHandleToIDB(handle: any) {
  try {
    const db = await openHandleDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(handle, "lastDir");
    hostFSStore.set({ savedHandleName: handle.name || null });
  } catch {
    /* IndexedDB may be disabled in some private contexts */
  }
}

export async function checkSavedHostHandle() {
  try {
    const db = await openHandleDB();
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get("lastDir");
    req.onsuccess = () => {
      if (req.result && req.result.name) {
        hostFSStore.set({ savedHandleName: req.result.name });
      }
    };
  } catch {
    /* ignore */
  }
}

export function ensureHostMountRoot() {
  if (!exists("/mnt")) mkdir("/mnt", true);
  if (!exists(HOST_MOUNT)) mkdir(HOST_MOUNT, true);
}

async function readHostFileContent(file: File): Promise<string> {
  const ext = extname(file.name);
  if (
    TEXT_EXTENSIONS.has(ext) ||
    file.type.startsWith("text/") ||
    file.type === "application/json"
  ) {
    if (file.size > 1_200_000) {
      const slice = file.slice(0, 200_000);
      return (
        (await slice.text()) +
        `\n\n[Preview truncated — file is ${(file.size / 1024 / 1024).toFixed(2)} MB on your computer]`
      );
    }
    return await file.text();
  }
  if (
    IMAGE_EXT.includes(ext) ||
    file.type.startsWith("image/") ||
    file.type.startsWith("audio/")
  ) {
    if (file.size <= 1_800_000) {
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
    }
  }
  return `[Computer file: ${file.name} (${(file.size / 1024).toFixed(1)} KB, type: ${file.type || ext || "binary"})]`;
}

async function scanDirectoryHandle(
  dirHandle: any,
  virtualPath: string,
  depth = 0,
  counter = { count: 0 },
) {
  if (depth > 5 || counter.count > 250) return counter.count;
  dirHandles.set(virtualPath, dirHandle);
  if (!exists(virtualPath)) mkdir(virtualPath, true);

  for await (const [name, handle] of dirHandle.entries()) {
    if (name === "node_modules" || name === ".git" || name === "dist") continue;
    if (counter.count > 250) break;
    const childPath = join(virtualPath, name);
    if (handle.kind === "directory") {
      await scanDirectoryHandle(handle, childPath, depth + 1, counter);
    } else if (handle.kind === "file") {
      try {
        const file: File = await handle.getFile();
        const content = await readHostFileContent(file);
        fileHandles.set(childPath, handle);
        writeFile(childPath, content);
        counter.count++;
      } catch {
        /* skip unreadable system files */
      }
    }
  }
  return counter.count;
}

/**
 * Mount a folder from the user's computer using File System Access API
 * or fall back to folder input if the browser doesn't expose showDirectoryPicker.
 */
export async function mountHostDirectory(
  fallbackInput?: HTMLInputElement | null,
): Promise<string | null> {
  ensureHostMountRoot();
  const win = window as any;
  if (typeof win.showDirectoryPicker === "function") {
    try {
      const handle = await win.showDirectoryPicker({ mode: "readwrite" });
      return await connectDirectoryHandle(handle);
    } catch (err: any) {
      if (err?.name === "AbortError") return null;
      // In file:// or restricted origins, fall back to input[webkitdirectory]
      if (fallbackInput) {
        fallbackInput.click();
        return null;
      }
      throw err;
    }
  }
  if (fallbackInput) {
    fallbackInput.click();
    return null;
  }
  return null;
}

export async function reconnectSavedHostDirectory(): Promise<string | null> {
  try {
    const db = await openHandleDB();
    const handle: any = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get("lastDir");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    if (!handle) return null;
    if (typeof handle.requestPermission === "function") {
      const perm = await handle.requestPermission({ mode: "readwrite" });
      if (perm !== "granted") {
        const ro = await handle.requestPermission({ mode: "read" });
        if (ro !== "granted") return null;
      }
    }
    return await connectDirectoryHandle(handle);
  } catch {
    return null;
  }
}

async function connectDirectoryHandle(handle: any): Promise<string> {
  ensureHostMountRoot();
  hostFSStore.set({ syncing: true });
  suppressSyncBack = true;
  try {
    const safeName = (handle.name || "ComputerFolder").replace(/[/\\]/g, "_");
    const mountPath = join(HOST_MOUNT, safeName);
    if (!exists(mountPath)) mkdir(mountPath, true);
    const count = await scanDirectoryHandle(handle, mountPath, 0, { count: 0 });
    await saveDirHandleToIDB(handle);
    const info: MountedFolderInfo = {
      name: safeName,
      mountPath,
      mode: "readwrite",
      fileCount: count,
      lastSynced: Date.now(),
      hasLiveHandle: true,
    };
    hostFSStore.set((s) => ({
      syncing: false,
      mounts: [
        ...s.mounts.filter((m) => m.mountPath !== mountPath),
        info,
      ],
    }));
    notify(
      `Connected "${safeName}"`,
      `${count} computer files mounted at ${mountPath}. Edits sync directly to your computer.`,
      "files",
    );
    return mountPath;
  } finally {
    suppressSyncBack = false;
    hostFSStore.set({ syncing: false });
  }
}

/**
 * Universal fallback: import a folder or set of files from `<input type="file">`
 * into `/mnt/host` so any browser (Safari, Firefox, or local file://) can browse
 * and work with computer files inside Web Dock.
 */
export async function importHostFilesList(
  files: FileList | File[],
  defaultFolderName = "ComputerFiles",
): Promise<string | null> {
  const list = Array.from(files);
  if (!list.length) return null;
  ensureHostMountRoot();
  hostFSStore.set({ syncing: true });
  suppressSyncBack = true;
  try {
    const firstRel = (list[0] as any).webkitRelativePath || "";
    const topFolder = firstRel.includes("/")
      ? firstRel.split("/")[0]
      : defaultFolderName;
    const mountPath = join(HOST_MOUNT, topFolder.replace(/[/\\]/g, "_"));
    if (!exists(mountPath)) mkdir(mountPath, true);
    let count = 0;
    for (const f of list.slice(0, 250)) {
      const rel: string = (f as any).webkitRelativePath || f.name;
      const parts = rel.split("/").filter(Boolean);
      const subParts = parts.length > 1 ? parts.slice(1) : parts;
      const targetPath = join(mountPath, subParts.join("/"));
      const parentDir = targetPath.slice(0, targetPath.lastIndexOf("/")) || mountPath;
      if (!exists(parentDir)) mkdir(parentDir, true);
      const content = await readHostFileContent(f);
      writeFile(targetPath, content);
      count++;
    }
    const info: MountedFolderInfo = {
      name: topFolder,
      mountPath,
      mode: "imported",
      fileCount: count,
      lastSynced: Date.now(),
      hasLiveHandle: false,
    };
    hostFSStore.set((s) => ({
      syncing: false,
      mounts: [
        ...s.mounts.filter((m) => m.mountPath !== mountPath),
        info,
      ],
    }));
    notify(
      `Mounted "${topFolder}"`,
      `${count} files from your computer are now available in ${mountPath}.`,
      "files",
    );
    return mountPath;
  } finally {
    suppressSyncBack = false;
    hostFSStore.set({ syncing: false });
  }
}

export async function refreshHostMounts() {
  for (const m of hostFSStore.get().mounts) {
    const h = dirHandles.get(m.mountPath);
    if (h) {
      await connectDirectoryHandle(h);
    }
  }
}

export function unmountHostFolder(mountPath: string) {
  dirHandles.delete(mountPath);
  for (const k of Array.from(fileHandles.keys())) {
    if (k.startsWith(mountPath + "/")) fileHandles.delete(k);
  }
  if (exists(mountPath)) {
    suppressSyncBack = true;
    try {
      remove(mountPath);
    } finally {
      suppressSyncBack = false;
    }
  }
  hostFSStore.set((s) => ({
    mounts: s.mounts.filter((m) => m.mountPath !== mountPath),
  }));
}

/**
 * Whenever Web Dock writes/creates/deletes a file under `/mnt/host/...`,
 * sync the change back to the user's real computer disk if a live handle is connected.
 */
export async function syncWriteToHostIfMounted(path: string, content: string) {
  if (suppressSyncBack || !path.startsWith(HOST_MOUNT + "/")) return;
  try {
    let handle = fileHandles.get(path);
    if (!handle) {
      const parentPath = path.slice(0, path.lastIndexOf("/"));
      const fileName = path.slice(path.lastIndexOf("/") + 1);
      const parentHandle = dirHandles.get(parentPath);
      if (parentHandle && typeof parentHandle.getFileHandle === "function") {
        handle = await parentHandle.getFileHandle(fileName, { create: true });
        fileHandles.set(path, handle);
      }
    }
    if (handle && typeof handle.createWritable === "function") {
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
    }
  } catch {
    /* Read-only handle or permission revoked */
  }
}

export async function syncMkdirToHostIfMounted(path: string) {
  if (suppressSyncBack || !path.startsWith(HOST_MOUNT + "/")) return;
  try {
    const parentPath = path.slice(0, path.lastIndexOf("/"));
    const dirName = path.slice(path.lastIndexOf("/") + 1);
    const parentHandle = dirHandles.get(parentPath);
    if (parentHandle && typeof parentHandle.getDirectoryHandle === "function") {
      const newHandle = await parentHandle.getDirectoryHandle(dirName, {
        create: true,
      });
      dirHandles.set(path, newHandle);
    }
  } catch {
    /* ignore */
  }
}

export async function syncRemoveToHostIfMounted(path: string) {
  if (suppressSyncBack || !path.startsWith(HOST_MOUNT + "/")) return;
  try {
    const parentPath = path.slice(0, path.lastIndexOf("/"));
    const name = path.slice(path.lastIndexOf("/") + 1);
    const parentHandle = dirHandles.get(parentPath);
    if (parentHandle && typeof parentHandle.removeEntry === "function") {
      await parentHandle.removeEntry(name, { recursive: isDir(path) });
      fileHandles.delete(path);
      dirHandles.delete(path);
    }
  } catch {
    /* ignore */
  }
}

window.addEventListener("webdock:host-sync", (ev: Event) => {
  const detail = (ev as CustomEvent).detail;
  if (!detail) return;
  if (detail.op === "write") {
    void syncWriteToHostIfMounted(detail.path, detail.content);
  } else if (detail.op === "mkdir") {
    void syncMkdirToHostIfMounted(detail.path);
  } else if (detail.op === "remove") {
    void syncRemoveToHostIfMounted(detail.path);
  }
});

void checkSavedHostHandle();
