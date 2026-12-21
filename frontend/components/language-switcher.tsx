"use client";

import { LOCALE_COOKIE, LOCALES, type Locale } from "@/lib/i18n/config";
import { useLocale, useT } from "@/lib/i18n/provider";

const LABELS: Record<Locale, { short: string; long: string }> = {
  fr: { short: "FR", long: "Français" },
  en: { short: "EN", long: "English" },
};

/** Garde la langue un an dans le cookie « lang », puis recharge la page. */
function switchTo(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
  window.location.reload();
}

/**
 * Sélecteur de langue FR / EN. Le choix est gardé un an dans le cookie « lang »,
 * puis la page est rechargée : le proxy affiche alors la version dans la bonne langue.
 */
export function LanguageSwitcher({
  className = "",
  tone = "light",
}: {
  className?: string;
  /** "dark" : sur le menu sombre */
  tone?: "light" | "dark";
}) {
  const dark = tone === "dark";
  const current = useLocale();
  const t = useT();

  function choose(locale: Locale) {
    if (locale !== current) switchTo(locale);
  }

  return (
    <div
      role="group"
      aria-label={t.common.language}
      className={`inline-flex rounded-full border p-0.5 ${
        dark ? "border-white/20" : "border-rule bg-sheet"
      } ${className}`}
    >
      {LOCALES.map((locale) => {
        const active = locale === current;
        return (
          <button
            key={locale}
            type="button"
            lang={locale}
            onClick={() => choose(locale)}
            aria-pressed={active}
            title={LABELS[locale].long}
            className={`rounded-full px-2.5 py-1 text-xs font-bold transition-colors ${
              active
                ? dark
                  ? "bg-highlighter text-night"
                  : "bg-graphite text-white"
                : dark
                  ? "text-night-text hover:text-white"
                  : "text-pencil hover:text-graphite"
            }`}
          >
            {LABELS[locale].short}
          </button>
        );
      })}
    </div>
  );
}
