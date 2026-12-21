// Expressions cron à 5 champs : « minute heure jour-du-mois mois jour-de-la-semaine ».
// Lecture, explication en français ou en anglais, et prochaines exécutions.

export type CronField = { values: number[]; any: boolean; step: number | null; raw: string };
export type Cron = { minute: CronField; hour: CronField; dom: CronField; month: CronField; dow: CronField };

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const MACROS: Record<string, string> = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *",
};

export class CronError extends Error {}

function toNumber(token: string, names: string[] | null, offset: number): number {
  const upper = token.toUpperCase();
  if (names) {
    const index = names.indexOf(upper);
    if (index !== -1) return index + offset;
  }
  if (!/^\d+$/.test(token)) throw new CronError(token);
  return Number(token);
}

function parseField(raw: string, min: number, max: number, names: string[] | null = null): CronField {
  const offset = names === MONTHS ? 1 : 0;
  const values = new Set<number>();
  let step: number | null = null;
  for (const part of raw.split(",")) {
    const [range, stepText] = part.split("/");
    if (stepText !== undefined) {
      if (!/^\d+$/.test(stepText) || Number(stepText) === 0) throw new CronError(part);
      step = Number(stepText);
    }
    let from = min;
    let to = max;
    if (range !== "*") {
      const [a, b] = range.split("-");
      from = toNumber(a, names, offset);
      to = b === undefined ? (stepText === undefined ? from : max) : toNumber(b, names, offset);
    }
    if (from < min || to > max || from > to) throw new CronError(part);
    for (let v = from; v <= to; v += step ?? 1) values.add(v);
  }
  return { values: [...values].sort((x, y) => x - y), any: raw === "*", step, raw };
}

export function parseCron(expression: string): Cron {
  const text = MACROS[expression.trim().toLowerCase()] ?? expression.trim();
  const parts = text.split(/\s+/);
  if (parts.length !== 5) throw new CronError(`${parts.length}`);
  const dow = parseField(parts[4], 0, 7, DAYS);
  // 7 = dimanche, comme 0
  dow.values = [...new Set(dow.values.map((v) => v % 7))].sort((x, y) => x - y);
  return {
    minute: parseField(parts[0], 0, 59),
    hour: parseField(parts[1], 0, 23),
    dom: parseField(parts[2], 1, 31),
    month: parseField(parts[3], 1, 12, MONTHS),
    dow,
  };
}

function matchesDay(cron: Cron, date: Date): boolean {
  const dom = cron.dom.values.includes(date.getDate());
  const dow = cron.dow.values.includes(date.getDay());
  // Règle de cron : si les deux champs « jour » sont restreints, l'un OU l'autre suffit
  if (!cron.dom.any && !cron.dow.any) return dom || dow;
  return dom && dow;
}

/** Les prochaines exécutions après `from` (heure locale), au plus `count`. */
export function nextRuns(cron: Cron, from: Date, count = 5): Date[] {
  const runs: Date[] = [];
  const day = new Date(from);
  day.setHours(0, 0, 0, 0);
  for (let i = 0; i < 366 * 5 && runs.length < count; i++, day.setDate(day.getDate() + 1)) {
    if (!cron.month.values.includes(day.getMonth() + 1) || !matchesDay(cron, day)) continue;
    for (const hour of cron.hour.values) {
      for (const minute of cron.minute.values) {
        const run = new Date(day);
        run.setHours(hour, minute, 0, 0);
        if (run > from) {
          runs.push(run);
          if (runs.length === count) return runs;
        }
      }
    }
  }
  return runs;
}

// ---------- Explication ----------

type Words = {
  every: string;
  everyMinute: string;
  everyNMinutes: (n: number) => string;
  everyHour: string;
  everyNHours: (n: number) => string;
  atMinutes: (list: string) => string;
  at: (times: string) => string;
  duringHours: (list: string) => string;
  onDays: (list: string) => string;
  onWeekdays: (list: string) => string;
  inMonths: (list: string) => string;
  or: string;
  and: string;
};

export function describeCron(cron: Cron, words: Words, locale: string): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const list = (items: string[]) =>
    items.length <= 1
      ? (items[0] ?? "")
      : `${items.slice(0, -1).join(", ")} ${words.and} ${items[items.length - 1]}`;
  const weekday = (d: number) =>
    new Date(2023, 0, 1 + d).toLocaleDateString(locale, { weekday: "long" });
  const month = (m: number) => new Date(2023, m - 1, 1).toLocaleDateString(locale, { month: "long" });

  const parts: string[] = [];
  const { minute, hour } = cron;

  if (minute.any && hour.any) parts.push(words.everyMinute);
  else if (minute.step && minute.raw.startsWith("*") && hour.any) parts.push(words.everyNMinutes(minute.step));
  else if (!minute.any && minute.values.length === 1 && hour.any) parts.push(words.atMinutes(pad(minute.values[0])));
  else if (!minute.any && !hour.any && minute.values.length * hour.values.length <= 6 && !hour.step) {
    const times = hour.values.flatMap((h) => minute.values.map((m) => `${pad(h)}:${pad(m)}`));
    parts.push(words.at(list(times)));
  } else {
    if (minute.step && minute.raw.startsWith("*")) parts.push(words.everyNMinutes(minute.step));
    else if (minute.any) parts.push(words.everyMinute);
    else parts.push(words.atMinutes(list(minute.values.map(pad))));
    if (hour.step && hour.raw.startsWith("*")) parts.push(words.everyNHours(hour.step));
    else if (!hour.any) parts.push(words.duringHours(list(hour.values.map((h) => `${pad(h)} h`))));
  }

  const days: string[] = [];
  if (!cron.dom.any) days.push(words.onDays(list(cron.dom.values.map(String))));
  if (!cron.dow.any) days.push(words.onWeekdays(list(cron.dow.values.map(weekday))));
  if (days.length) parts.push(days.join(` ${words.or} `));
  if (!cron.month.any) parts.push(words.inMonths(list(cron.month.values.map(month))));

  const sentence = parts.join(", ");
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}
