import { useLayoutEffect, useRef } from "react";

// Clone the rendered window, not the React app: previews must not start duplicate app processes.
export default function WindowThumbnail({ windowId }: { windowId: string }) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const target = host.current;
    const source = document.querySelector<HTMLElement>(
      `[data-window-id="${windowId}"] .window-inner`,
    );
    if (!target || !source) return;
    const clone = source.cloneNode(true) as HTMLElement;
    clone.querySelectorAll("iframe,video,audio,script").forEach((el) => {
      const replacement = document.createElement("div");
      replacement.style.cssText =
        "height:100%;display:grid;place-items:center;background:var(--surface-2);color:var(--muted);font:16px system-ui";
      replacement.textContent =
        el.tagName === "IFRAME" ? "External web content" : "Media playback";
      el.replaceWith(replacement);
    });
    const inputs = source.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement
    >("input,textarea");
    clone
      .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        "input,textarea",
      )
      .forEach((el, i) => {
        if (inputs[i]) el.value = inputs[i].value;
        el.readOnly = true;
        el.tabIndex = -1;
      });
    const canvases = source.querySelectorAll("canvas");
    clone.querySelectorAll("canvas").forEach((el, i) => {
      try {
        if (canvases[i]) el.getContext("2d")?.drawImage(canvases[i], 0, 0);
      } catch {
        /* A GPU canvas may not permit readback. */
      }
    });
    clone.querySelectorAll<HTMLElement>("button,a,select").forEach((el) => {
      el.tabIndex = -1;
    });
    const width = source.clientWidth,
      height = source.clientHeight;
    clone.style.cssText = `position:absolute;width:${width}px;height:${height}px;transform-origin:top left;border:0;border-radius:0;box-shadow:none;pointer-events:none;`;
    target.replaceChildren(clone);
    const fit = () => {
      const scale = Math.min(
        target.clientWidth / width,
        target.clientHeight / height,
      );
      clone.style.transform = `scale(${scale})`;
      clone.style.left = `${(target.clientWidth - width * scale) / 2}px`;
      clone.style.top = `${(target.clientHeight - height * scale) / 2}px`;
    };
    const observer = new ResizeObserver(fit);
    observer.observe(target);
    fit();
    return () => {
      observer.disconnect();
      target.replaceChildren();
    };
  }, [windowId]);
  return (
    <div
      ref={host}
      className="overview-thumbnail pointer-events-none relative h-full w-full overflow-hidden"
      aria-hidden="true"
    />
  );
}
