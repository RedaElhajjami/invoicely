// Langues de l'app. La langue choisie est gardée dans un cookie « lang » ;
// le proxy réécrit chaque URL vers /fr/... ou /en/... sans que l'adresse change.

export const LOCALES = ["fr", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "fr";
export const LOCALE_COOKIE = "lang";

/** Locale complète pour Intl (montants, dates, nombres). */
export const INTL_LOCALE: Record<Locale, string> = { fr: "fr-FR", en: "en-US" };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** Première langue connue dans l'en-tête Accept-Language du navigateur. */
export function localeFromAcceptLanguage(header: string | null): Locale {
  for (const part of (header ?? "").split(",")) {
    const code = part.split(";")[0].trim().slice(0, 2).toLowerCase();
    if (isLocale(code)) return code;
  }
  return DEFAULT_LOCALE;
}
