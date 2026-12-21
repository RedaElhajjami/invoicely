import { isLocale, DEFAULT_LOCALE, type Locale } from "./config";
import { en } from "./en";
import { fr, type Dictionary } from "./fr";

const DICTIONARIES: Record<Locale, Dictionary> = { fr, en };

/** Les textes d'une langue (utilisable côté serveur et côté client). */
export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}

/** "en" -> "en", "de" ou undefined -> langue par défaut. */
export function toLocale(value: unknown): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export type { Dictionary, Locale };
