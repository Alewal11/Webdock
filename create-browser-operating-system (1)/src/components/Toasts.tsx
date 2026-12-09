import { useEffect, useRef } from "react";
import { Bell } from "lucide-react";
import { dismissToast, useOS } from "../os/store";
import { AppIcon } from "../os/icons";
import { sfx } from "../os/sound";

export default function Toasts() {
  const toasts = useOS((s) => s.toasts);
  const session = useOS((s) => s.session);
  const panelOpen = useOS((s) => s.panel !== null);
  const layout = useOS((s) => s.settings.layout);
  const prev = useRef(0);

  useEffect(() => {
    if (toasts.length > prev.current) sfx.notify();
    prev.current = toasts.length;
  }, [toasts.length]);

  if (session !== "desktop" || panelOpen) return null;
  return (
    <div
      className="pointer-events-none fixed right-3 z-[9800] flex w-[min(340px,calc(100vw-24px))] flex-col gap-2"
      style={{ bottom: layout === "mac" ? 100 : 68 }}
    >
      {toasts.map((t) => (
        <button
          key={t.id}
          onClick={() => dismissToast(t.id)}
          className="glass-strong animate-toast pointer-events-auto flex items-start gap-3 rounded-xl border border-line p-3 text-left shadow-2xl shadow-black/40"
        >
          {t.appId ? (
            <AppIcon appId={t.appId} size={34} />
          ) : (
            <div className="grid size-[34px] shrink-0 place-items-center rounded-lg bg-accent text-accent-fg">
              <Bell size={17} />
            </div>
          )}
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold text-fg">
              {t.title}
            </div>
            {t.body && (
              <div className="mt-0.5 line-clamp-3 text-xs text-muted">
                {t.body}
              </div>
            )}
          </div>
        </button>
      ))}
    </div>
  );
}
