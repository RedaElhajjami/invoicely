"use client";

import { useState, type KeyboardEvent } from "react";

import { CheckIcon } from "@/components/icons";
import { useT } from "@/lib/i18n/provider";

/** Les trois modes de compte en onglets : ce que chacun trouve dans son menu. */
export function ModeTabs() {
  const t = useT();
  const modes = t.home.modes;
  const [active, setActive] = useState(0);
  const mode = modes[active];

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = (active + (event.key === "ArrowRight" ? 1 : modes.length - 1)) % modes.length;
    setActive(next);
    document.getElementById(`mode-tab-${modes[next].id}`)?.focus();
  }

  return (
    <div className="mt-10">
      <div role="tablist" aria-label={t.home.modesTitle} className="grid grid-cols-3 gap-1 rounded-full border border-rule bg-sheet p-1 sm:inline-flex">
        {modes.map((m, i) => (
          <button
            key={m.id}
            id={`mode-tab-${m.id}`}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-controls="mode-panel"
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={onKeyDown}
            className={`rounded-full px-2 py-2 text-[0.8125rem] font-semibold whitespace-nowrap transition-colors sm:px-5 sm:text-sm ${
              i === active ? "bg-night text-white" : "text-pencil hover:text-graphite"
            }`}
          >
            {m.name}
          </button>
        ))}
      </div>

      <div
        id="mode-panel"
        role="tabpanel"
        aria-labelledby={`mode-tab-${mode.id}`}
        className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[1fr_1.2fr] lg:items-start"
      >
        {/* La clé change avec le mode : le panneau rejoue son entrée */}
        <p key={`text-${mode.id}`} className="tab-in display text-3xl leading-tight font-bold sm:text-4xl">
          {mode.text}
        </p>
        <ul key={`list-${mode.id}`} className="sheet divide-y divide-rule">
          {mode.items.map((item, i) => (
            <li
              key={item}
              style={{ animationDelay: `${i * 70}ms` }}
              className="tab-in flex items-center gap-3 px-5 py-4 font-semibold"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink-wash text-ink">
                <CheckIcon size={13} strokeWidth={3} />
              </span>
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
