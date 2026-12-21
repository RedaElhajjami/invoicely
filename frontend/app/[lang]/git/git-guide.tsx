"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";

import { CheckIcon, CopyIcon, SearchIcon } from "@/components/icons";
import { GIT_CHAPTERS, normalizeSearch, recipeAnchor, searchableText, type GitCommand, type GitRecipe } from "@/lib/git-guide";
import type { Locale } from "@/lib/i18n/config";
import { useFormat, useT } from "@/lib/i18n/provider";

/** Le guide : sommaire à gauche, recherche, puis les chapitres. */
export function GitGuide() {
  const t = useT();
  const { locale } = useFormat();
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);

  const chapters = useMemo(() => {
    const q = normalizeSearch(deferred.trim());
    if (!q) return GIT_CHAPTERS;
    const words = q.split(/\s+/);
    return GIT_CHAPTERS.map((chapter) => ({
      ...chapter,
      items: chapter.items.filter((item) => {
        const text = `${normalizeSearch(chapter.title[locale])} ${searchableText(item, locale)}`;
        return words.every((w) => text.includes(w));
      }),
    })).filter((chapter) => chapter.items.length > 0);
  }, [deferred, locale]);

  const count = chapters.reduce((n, c) => n + c.items.length, 0);
  const searching = deferred.trim() !== "";

  // Arrivée depuis Ctrl+K (/git#oops) ou clic dans le sommaire : on descend au chapitre
  useEffect(() => {
    const scroll = () => {
      const id = window.location.hash.slice(1);
      if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
    };
    scroll();
    window.addEventListener("hashchange", scroll);
    return () => window.removeEventListener("hashchange", scroll);
  }, []);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[13rem_1fr]">
      <nav aria-label={t.git.chaptersLabel} className="hidden lg:sticky lg:top-6 lg:block">
        <ul className="space-y-0.5 border-l border-rule">
          {GIT_CHAPTERS.map((chapter) => (
            <li key={chapter.id}>
              <a
                href={`#${chapter.id}`}
                className="-ml-px block border-l-2 border-transparent py-1.5 pl-4 text-sm text-pencil hover:border-ink hover:text-ink"
              >
                {chapter.title[locale]}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="min-w-0 space-y-8">
        <div>
          <label htmlFor="git-search" className="sr-only">
            {t.git.searchLabel}
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-pencil">
              <SearchIcon size={18} />
            </span>
            <input
              id="git-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.git.searchPlaceholder}
              autoComplete="off"
              className="input min-h-12 pl-11 text-base"
            />
          </div>
          {searching && (
            <p aria-live="polite" className="mt-2 text-sm text-pencil">
              {count > 0 ? t.git.results(count) : t.git.noResult}
            </p>
          )}
        </div>

        {chapters.map((chapter) => (
          <section key={chapter.id} id={chapter.id} aria-labelledby={`${chapter.id}-title`} className="scroll-mt-6">
            <h2 id={`${chapter.id}-title`} className="display text-2xl font-bold">
              {chapter.title[locale]}
            </h2>
            <p className="mt-1 max-w-[65ch] text-pencil">{chapter.intro[locale]}</p>
            <ul className="sheet mt-4 overflow-hidden">
              {chapter.items.map((item) =>
                item.kind === "command" ? (
                  <CommandRow key={item.cmd} item={item} locale={locale} />
                ) : (
                  <RecipeRow key={item.question.fr} id={recipeAnchor(chapter.id, item)} item={item} locale={locale} />
                ),
              )}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function CommandRow({ item, locale }: { item: GitCommand; locale: Locale }) {
  return (
    <li className="space-y-2 border-b border-rule px-5 py-4 last:border-b-0">
      <Terminal cmd={item.cmd} />
      <p className="max-w-[65ch] text-[0.9375rem]">{item.text[locale]}</p>
      {item.warn && <Warning text={item.warn[locale]} />}
    </li>
  );
}

/** Une situation : la question en titre, puis les étapes dans l'ordre. */
function RecipeRow({ id, item, locale }: { id: string; item: GitRecipe; locale: Locale }) {
  return (
    <li id={id} className="scroll-mt-6 border-b border-rule px-5 py-5 last:border-b-0">
      <h3 className="text-lg leading-snug font-bold">{item.question[locale]}</h3>
      <ol className="mt-3 space-y-3">
        {item.steps.map((s, i) => (
          <li key={i} className="flex gap-3">
            {item.steps.length > 1 && (
              <span
                aria-hidden="true"
                className="figures mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-ink-wash text-xs font-bold text-ink"
              >
                {i + 1}
              </span>
            )}
            <div className="min-w-0 flex-1 space-y-2">
              <p className="max-w-[65ch] text-[0.9375rem]">{s.text[locale]}</p>
              {s.cmd && <Terminal cmd={s.cmd} />}
            </div>
          </li>
        ))}
      </ol>
      {item.warn && (
        <div className="mt-3">
          <Warning text={item.warn[locale]} />
        </div>
      )}
    </li>
  );
}

/** La commande telle qu'on la tape, avec un bouton pour la copier. */
function Terminal({ cmd }: { cmd: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-start gap-2 rounded-lg bg-night py-2 pr-2 pl-4 text-white">
      <code className="min-w-0 flex-1 py-1 font-mono text-[0.875rem] leading-relaxed break-words">
        <span aria-hidden="true" className="mr-2 text-white/40 select-none">
          $
        </span>
        {cmd}
      </code>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard.writeText(cmd).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          });
        }}
        aria-label={copied ? t.git.copied : t.git.copy}
        title={copied ? t.git.copied : t.git.copy}
        className="grid size-8 shrink-0 place-items-center rounded-md text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-highlighter"
      >
        {copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
      </button>
    </div>
  );
}

function Warning({ text }: { text: string }) {
  const t = useT();
  return (
    <p className="max-w-[65ch] rounded-lg bg-overdue-wash px-3 py-2 text-sm text-overdue">
      <span className="font-bold">{t.git.warn}</span>{" "}
      {text}
    </p>
  );
}
