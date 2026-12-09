import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { hideMenu, useOS } from "../os/store";
import { cn } from "../utils/cn";

export default function ContextMenu() {
  const menu = useOS((s) => s.menu);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: 0, top: 0 });

  useLayoutEffect(() => {
    if (!menu || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    setPos({
      left: Math.max(6, Math.min(menu.x, window.innerWidth - r.width - 6)),
      top: Math.max(6, Math.min(menu.y, window.innerHeight - r.height - 6)),
    });
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && hideMenu();
    window.addEventListener("keydown", onKey);
    window.addEventListener("blur", hideMenu);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", hideMenu);
    };
  }, [menu]);

  if (!menu) return null;
  return (
    <div
      className="fixed inset-0 z-[10000]"
      onPointerDown={hideMenu}
      onContextMenu={(e) => {
        e.preventDefault();
        hideMenu();
      }}
    >
      <div
        ref={ref}
        className="glass-strong animate-pop absolute min-w-[200px] rounded-xl border border-line p-1.5 shadow-2xl shadow-black/40"
        style={{ left: pos.left, top: pos.top, transformOrigin: "top left" }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {menu.items.map((it, i) =>
          it.separator ? (
            <div key={i} className="mx-1 my-1 h-px bg-line" />
          ) : (
            <button
              key={i}
              disabled={it.disabled}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors disabled:opacity-40",
                it.danger
                  ? "text-red-400 hover:bg-red-500/15"
                  : "text-fg hover:bg-accent/20",
              )}
              onClick={() => {
                hideMenu();
                it.onClick?.();
              }}
            >
              <span className="grid w-4 place-items-center text-muted">
                {it.icon}
              </span>
              <span className="flex-1 truncate">{it.label}</span>
              {it.hint && (
                <span className="text-[11px] text-muted">{it.hint}</span>
              )}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
