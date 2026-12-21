// Calculs de jours en heure locale (une échéance "2026-12-20" = minuit chez l'utilisateur).

const DAY_MS = 24 * 60 * 60 * 1000;

/** Minuit (heure locale) du jour d'une date ISO, en millisecondes. */
export function localDay(iso: string): number {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00`) : new Date(iso);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** Minuit aujourd'hui (heure locale). */
export function today(): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now.getTime();
}

/** Nombre de jours entre aujourd'hui et la date (négatif = dans le passé). */
export function daysFromToday(iso: string, from = today()): number {
  return Math.round((localDay(iso) - from) / DAY_MS);
}

export { DAY_MS };
