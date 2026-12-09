import { useState } from "react";
import {
  ArrowUpRight,
  ExternalLink,
  Code2,
  Search,
  Settings2,
  Sparkles,
} from "lucide-react";
import { CRAFT_APPS, promptExternalPopup } from "../os/catalog";
import { ask, openApp, os, useSettings, type AppProps } from "../os/store";
import { safeURL } from "../os/persist";

export function craftURL(id: string) {
  const s = os.get().settings;
  const app = CRAFT_APPS.find((a) => a.id === id);
  return (
    s.craftURLs[id] ||
    (app?.selfHosted && s.craftBase === "https://artcraftsuite.org/app"
      ? `https://getartcraft.com/apps/${id}`
      : `${s.craftBase.replace(/\/$/, "")}/${id}/`)
  );
}
export function launchCraft(id: string, popout = false) {
  const a = CRAFT_APPS.find((c) => c.id === id);
  if (!a) return;
  if (popout) {
    void promptExternalPopup(craftURL(id), a.name);
    return;
  }
  openApp("webapp", {
    title: a.name,
    url: craftURL(id),
    craft: id,
    requiresHost:
      (!a.web || !!a.selfHosted) &&
      !os.get().settings.craftURLs[id] &&
      os.get().settings.craftBase === "https://artcraftsuite.org/app",
  });
}
export default function ArtCraft(_: AppProps) {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All apps");
  const { craftBase } = useSettings();
  const apps = CRAFT_APPS.filter(
    (a) =>
      (category === "All apps" || a.category === category) &&
      `${a.name} ${a.desc}`.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div className="h-full overflow-auto p-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[1.5px] text-accent">
            <Sparkles size={12} /> THE OPEN CREATIVE SUITE
          </div>
          <h1 className="text-[34px] font-semibold tracking-[-1.4px]">
            ArtCraft. Make your thing.
          </h1>
          <p className="mt-2 text-[12px] text-muted">
            17 independent tools. One creative workspace. Open source at heart.
          </p>
        </div>
        <a
          className="wd-secondary"
          href="https://github.com/storytold"
          target="_blank"
          rel="noreferrer"
        >
          <Code2 size={14} /> Source <ArrowUpRight size={12} />
        </a>
      </div>
      <div className="my-6 flex flex-wrap items-center gap-2">
        {["All apps", "Creative", "3D & Motion", "Office & CAD"].map((c) => (
          <button
            key={c}
            className={`rounded-md px-3 py-2 text-[11px] ${c === category ? "bg-accent/10 font-medium text-accent" : "text-muted hover:bg-surface-2"}`}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2 rounded-lg border border-line px-3">
          <Search size={13} className="text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Find your craft"
            className="w-32 bg-transparent py-2 text-[11px] outline-none"
          />
        </div>
      </div>
      <div className="craft-grid">
        {apps.map((a) => (
          <div key={a.id} className="craft-tile">
            <button
              className="w-full text-left"
              onClick={() => launchCraft(a.id)}
            >
              <div
                className="mb-4 grid size-11 place-items-center rounded-xl text-[17px] font-semibold"
                style={{
                  background: `${a.color}18`,
                  color: a.color,
                  boxShadow: `inset 0 0 0 1px ${a.color}22`,
                }}
              >
                {a.short}
              </div>
              <h2 className="text-[13px] font-semibold">{a.name}</h2>
              <p className="mt-1 h-8 text-[10px] leading-4 text-muted">
                {a.desc}
              </p>
            </button>
            <div className="mt-3 flex items-center justify-between">
              <button
                className="text-[10px] font-medium text-accent"
                onClick={() => launchCraft(a.id)}
              >
                Open app <span className="ml-1">&rarr;</span>
              </button>
              <button
                className="wd-iconbtn"
                title={`Pop out ${a.name}`}
                onClick={() => launchCraft(a.id, true)}
              >
                <ExternalLink size={12} />
              </button>
            </div>
          </div>
        ))}
      </div>
      {!apps.length && (
        <p className="p-8 text-center text-muted">No matching apps.</p>
      )}
      <div className="mt-6 flex items-center gap-3 border-t border-line pt-4 text-[10px] leading-5 text-muted">
        <span className="flex-1">
          Browser apps are loaded from {craftBase}. Some apps require a
          self-hosted browser deployment; FilmCraft officially lists native
          builds. All 17 launch entries are included. Browser availability and
          embedding depend on the host.
        </span>
        <button
          className="wd-secondary shrink-0"
          onClick={() => openApp("settings", { tab: "apps" })}
        >
          <Settings2 size={12} /> App URLs
        </button>
      </div>
    </div>
  );
}
export function AddAppButton({
  onAdd,
}: {
  onAdd: (app: { id: string; name: string; url: string }) => void;
}) {
  return (
    <button
      className="wd-secondary"
      onClick={async () => {
        const name = await ask.prompt(
          "Add a web app",
          "",
          "Give your app a name.",
        );
        if (!name?.trim()) return;
        const url = await ask.prompt(
          "App address",
          "https://",
          "Use an HTTPS URL. The app must allow embedding.",
        );
        const safe = url && safeURL(url);
        if (!safe) {
          if (url)
            void ask.alert(
              "Invalid URL",
              "Enter a complete http:// or https:// address.",
            );
          return;
        }
        onAdd({ id: `custom-${Date.now()}`, name: name.trim(), url: safe });
      }}
    >
      + Add web app
    </button>
  );
}
