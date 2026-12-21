import { INTL_LOCALE, type Locale } from "./config";

// Formats qui dépendent de la langue. Les montants restent des entiers en centimes.

export function formatMoney(cents: number, currency = "EUR", locale: Locale = "fr"): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale], { style: "currency", currency }).format(
    cents / 100,
  );
}

/** Montant arrondi à l'unité, compact au-delà de 10 000 (axes de graphique). */
export function formatMoneyCompact(cents: number, currency: string, locale: Locale): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale], {
    style: "currency",
    currency,
    notation: cents >= 1_000_000 ? "compact" : "standard",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

/** Comme formatMoney, sans ",00" quand le montant tombe juste (grands titres). */
export function formatMoneyShort(cents: number, currency = "EUR", locale: Locale = "fr"): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale], {
    style: "currency",
    currency,
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

const DATE_STYLES = {
  short: { day: "numeric", month: "short", year: "numeric" },
  long: { day: "numeric", month: "long", year: "numeric" },
  full: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
  dayTime: { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
  time: { hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
  month: { month: "short" },
  monthYear: { month: "long", year: "numeric" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

export type DateStyle = keyof typeof DATE_STYLES;

/**
 * Formate une date ISO. Une date seule ("2026-12-20") est lue en heure locale,
 * sinon `new Date` la lirait en UTC et pourrait afficher la veille.
 */
export function formatDate(iso: string, style: DateStyle, locale: Locale): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00`) : new Date(iso);
  return date.toLocaleString(INTL_LOCALE[locale], DATE_STYLES[style]);
}

export function formatNumber(value: number, locale: Locale): string {
  return value.toLocaleString(INTL_LOCALE[locale]);
}

/** Séparateur décimal affiché dans les champs : "," en français, "." en anglais. */
export function decimalSeparator(locale: Locale): string {
  return locale === "fr" ? "," : ".";
}

/** 15050 -> "150,50" (fr) ou "150.50" (en), pour pré-remplir un champ. */
export function centsToInput(cents: number, locale: Locale = "fr"): string {
  return (cents / 100).toFixed(2).replace(".", decimalSeparator(locale));
}

/** "1.50" (format API) -> "1,5" (fr) ou "1.5" (en). */
export function decimalToInput(value: string, locale: Locale = "fr"): string {
  return value
    .replace(/(\.\d*?)0+$/, "$1")
    .replace(/\.$/, "")
    .replace(".", decimalSeparator(locale));
}

/** Fonctions de format liées à une langue (pratique dans les composants). */
export function makeFormat(locale: Locale) {
  return {
    locale,
    money: (cents: number, currency?: string) => formatMoney(cents, currency, locale),
    moneyShort: (cents: number, currency?: string) => formatMoneyShort(cents, currency, locale),
    moneyCompact: (cents: number, currency: string) => formatMoneyCompact(cents, currency, locale),
    date: (iso: string, style: DateStyle = "short") => formatDate(iso, style, locale),
    number: (value: number) => formatNumber(value, locale),
    toInput: (cents: number) => centsToInput(cents, locale),
    decimal: (value: string) => decimalToInput(value, locale),
    decimalSeparator: decimalSeparator(locale),
  };
}

export type Format = ReturnType<typeof makeFormat>;
