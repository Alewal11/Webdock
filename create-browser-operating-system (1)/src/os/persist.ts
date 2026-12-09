import { useState, type SetStateAction } from "react";

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`webdock.${key}`);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
let lastStorageWarning = 0;
export function saveJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(`webdock.${key}`, JSON.stringify(value));
    return true;
  } catch {
    if (Date.now() - lastStorageWarning > 5000) {
      lastStorageWarning = Date.now();
      window.dispatchEvent(new Event("webdock:storage-error"));
    }
    return false;
  }
}
export function usePersistent<T>(key: string, initial: T) {
  const [value, set] = useState<T>(() => loadJSON(key, initial));
  const update = (next: SetStateAction<T>) =>
    set((previous) => {
      const result =
        typeof next === "function" ? (next as (v: T) => T)(previous) : next;
      saveJSON(key, result);
      return result;
    });
  return [value, update] as const;
}
export function downloadText(
  name: string,
  content: string,
  type = "text/plain",
) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
export function safeURL(input: string): string | null {
  try {
    const url = new URL(input);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
export function popup(url: string) {
  if (!safeURL(url)) return false;
  const win = window.open(
    url,
    "_blank",
    "popup=yes,width=1280,height=860,noopener,noreferrer",
  );
  return win !== null;
}
