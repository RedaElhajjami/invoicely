"use client";

import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState, type ComponentType, type KeyboardEvent } from "react";

import {
  ActivityIcon,
  BoardIcon,
  BranchIcon,
  ClientsIcon,
  GlobeIcon,
  InvoiceIcon,
  PulseIcon,
  PullRequestIcon,
  RocketIcon,
  SearchIcon,
  SettingsIcon,
  ToolsIcon,
} from "@/components/icons";
import { isFreelance, useAccountMode } from "@/lib/account-mode";
import { GIT_CHAPTERS, recipeAnchor } from "@/lib/git-guide";
import { useFormat, useT } from "@/lib/i18n/provider";
import { TOOL_IDS } from "@/lib/tools";

type Entry = {
  id: string;
  group: "pages" | "tools" | "guide";
  label: string;
  hint?: string;
  href: string;
  Icon?: ComponentType<{ size?: number }>;
};

/** Minuscules sans accents : « reglages » trouve « Réglages ». */
const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export const PALETTE_EVENT = "invoicely:palette";

/** Ouvre la recherche depuis n'importe quel bouton (le menu, par exemple). */
export function openPalette() {
  window.dispatchEvent(new Event(PALETTE_EVENT));
}

/** Recherche rapide (Ctrl+K ou ⌘K) : aller à une page ou à un outil de la boîte à outils. */
export function CommandPalette() {
  const t = useT();
  const { locale } = useFormat();
  const router = useRouter();
  const mode = useAccountMode();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((o) => !o);
      }
    }
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(PALETTE_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(PALETTE_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    if (open) {
      returnFocus.current = document.activeElement as HTMLElement | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- remise à zéro à l'ouverture
      setQuery("");
      setActive(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    } else {
      returnFocus.current?.focus();
    }
  }, [open]);

  const entries = useMemo<Entry[]>(() => {
    const pages: Entry[] = [
      ...(isFreelance(mode)
        ? [
            { id: "dashboard", href: "/dashboard", Icon: PulseIcon },
            { id: "invoices", href: "/invoices", Icon: InvoiceIcon },
            { id: "clients", href: "/clients", Icon: ClientsIcon },
          ]
        : []),
      { id: "activity", href: "/activity", Icon: ActivityIcon },
      { id: "reviews", href: "/reviews", Icon: PullRequestIcon },
      { id: "projects", href: "/projects", Icon: BoardIcon },
      { id: "sites", href: "/sites", Icon: GlobeIcon },
      { id: "deploys", href: "/deploys", Icon: RocketIcon },
      { id: "tools", href: "/tools", Icon: ToolsIcon },
      { id: "git", href: "/git", Icon: BranchIcon },
      { id: "settings", href: "/settings", Icon: SettingsIcon },
    ].map((p) => ({ ...p, group: "pages" as const, label: t.nav[p.id as keyof typeof t.nav] as string }));
    const tools: Entry[] = TOOL_IDS.map((id) => ({
      id: `tool-${id}`,
      group: "tools",
      label: t.tools.items[id].name,
      hint: t.tools.items[id].text,
      href: `/tools#${id}`,
    }));
    // Le guide Git : chaque chapitre, et chaque situation « je me suis trompé »
    const guide: Entry[] = GIT_CHAPTERS.flatMap((chapter) => [
      { id: `git-${chapter.id}`, group: "guide" as const, label: chapter.title[locale], href: `/git#${chapter.id}` },
      ...chapter.items.flatMap((item) => {
        if (item.kind !== "recipe") return [];
        const anchor = recipeAnchor(chapter.id, item);
        return [{ id: `git-${anchor}`, group: "guide" as const, label: item.question[locale], href: `/git#${anchor}` }];
      }),
    ]);
    return [...pages, ...tools, ...guide];
  }, [mode, t, locale]);

  const results = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return entries.filter((e) => e.group !== "guide"); // le guide apparaît dès qu'on tape
    return entries.filter((e) => normalize(`${e.label} ${e.hint ?? ""} ${e.id}`).includes(q));
  }, [entries, query]);

  function go(entry: Entry) {
    setOpen(false);
    const [path, hash] = entry.href.split("#");
    if (hash && window.location.pathname.endsWith(path)) {
      // Déjà sur la boîte à outils : on change seulement d'outil
      window.history.pushState(null, "", `#${hash}`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    } else router.push(entry.href);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") setOpen(false);
    else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (event.key === "Enter" && results[active]) {
      event.preventDefault();
      go(results[active]);
    }
  }

  if (!open) return null;

  let lastGroup: Entry["group"] | null = null;
  // Rendu dans <body> : au-dessus de tout, même du menu latéral
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-night/50 px-4 pt-[12vh]" onMouseDown={() => setOpen(false)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.palette.open}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
        className="document w-full max-w-lg text-graphite overflow-hidden !rounded-xl"
      >
        <div className="flex items-center gap-3 border-b border-rule px-4">
          <SearchIcon size={18} className="shrink-0 text-pencil" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            placeholder={t.palette.placeholder}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            aria-activedescendant={results[active] ? `palette-${results[active].id}` : undefined}
            className="min-h-14 w-full bg-transparent text-base outline-none"
          />
          <kbd className="rounded border border-rule px-1.5 font-mono text-xs text-pencil">Esc</kbd>
        </div>
        <ul id="palette-results" role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 && <li className="px-3 py-6 text-center text-pencil">{t.palette.empty}</li>}
          {results.map((entry, i) => {
            const heading = entry.group !== lastGroup ? entry.group : null;
            lastGroup = entry.group;
            return (
              <li key={entry.id} role="presentation">
                {heading && (
                  <p className="px-3 pt-2 pb-1 text-xs font-semibold text-pencil">{t.palette[heading]}</p>
                )}
                <div
                  id={`palette-${entry.id}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(entry)}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 ${
                    i === active ? "bg-ink-wash text-ink" : ""
                  }`}
                >
                  {entry.Icon ? (
                    <entry.Icon size={16} />
                  ) : (
                    <span aria-hidden="true" className="w-4 text-center font-mono text-xs font-bold">#</span>
                  )}
                  <span className="font-semibold">{entry.label}</span>
                  {entry.hint && <span className="truncate text-sm text-pencil">{entry.hint}</span>}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="border-t border-rule px-4 py-2 text-xs text-pencil">{t.palette.hint}</p>
      </div>
    </div>,
    document.body,
  );
}
