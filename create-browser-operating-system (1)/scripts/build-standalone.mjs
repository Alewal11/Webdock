import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = path.join(root, "index.html");
const previous = readFileSync(target, "utf8");
// Develop with React, ship a dependency-free document. No build step is needed to use it.
const entry = `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="theme-color" content="#0b3d3a"><meta name="description" content="Web Dock — a desktop that opens from one HTML file."><title>Web Dock</title><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='10' fill='%230b3d3a'/%3E%3Cpath d='M14 18v28h12V28h12v18h12V18' fill='none' stroke='%2378d6c8' stroke-width='5' stroke-linejoin='round'/%3E%3Cpath d='M22 18h20' stroke='%23f0b429' stroke-width='5' stroke-linecap='round'/%3E%3C/svg%3E"></head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>`;
try {
  writeFileSync(target, entry);
  execSync("npm run build", { cwd: root, stdio: "inherit" });
  const html = readFileSync(path.join(root, "dist/index.html"), "utf8");
  if (
    /<script\b[^>]*\bsrc\s*=/i.test(html) ||
    /<link\b[^>]*rel="stylesheet"/i.test(html)
  )
    throw new Error("Build contains external script or style dependencies.");
  copyFileSync(path.join(root, "dist/index.html"), target);
  console.log(
    `Standalone index.html ready (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB). Open it directly in your browser.`,
  );
} catch (error) {
  writeFileSync(target, previous);
  throw error;
}
