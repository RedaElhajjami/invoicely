"use client";

import { useEffect, useMemo, useState } from "react";

import { CopyButton } from "@/components/copy-button";
import { INTL_LOCALE } from "@/lib/i18n/config";
import { useFormat, useT } from "@/lib/i18n/provider";

import { Verdict } from "./shared";

/** "1766300000" (secondes), "1766300000000" (ms) ou une date lisible -> Date. */
function parseInput(text: string): Date | null {
  const value = text.trim();
  if (!value) return null;
  if (/^-?\d+(\.\d+)?$/.test(value)) {
    const n = Number(value);
    // Au-delà de 10^11, c'est forcément des millisecondes (10^11 s = an 5138)
    return new Date(Math.abs(n) >= 1e11 ? n : n * 1000);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function relative(date: Date, now: number, locale: string): string {
  const seconds = Math.round((date.getTime() - now) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
    ["second", 1],
  ];
  const [unit, size] = units.find(([, s]) => Math.abs(seconds) >= s) ?? ["second", 1];
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(Math.round(seconds / size), unit);
}

export function TimestampTool() {
  const t = useT();
  const f = useFormat();
  const [now, setNow] = useState(() => Date.now());
  const [input, setInput] = useState(() => String(Math.floor(Date.now() / 1000)));

  // L'horloge « maintenant » avance chaque seconde
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const date = useMemo(() => parseInput(input), [input]);
  const locale = INTL_LOCALE[f.locale];

  const rows: [string, string][] = date
    ? [
        [t.tools.timestamp.local, date.toLocaleString(locale, { dateStyle: "full", timeStyle: "medium", hourCycle: "h23" })],
        [t.tools.timestamp.utc, date.toLocaleString(locale, { dateStyle: "full", timeStyle: "medium", hourCycle: "h23", timeZone: "UTC" })],
        [t.tools.timestamp.iso, date.toISOString()],
        [t.tools.timestamp.unixS, String(Math.floor(date.getTime() / 1000))],
        [t.tools.timestamp.unixMs, String(date.getTime())],
        [t.tools.timestamp.relative, relative(date, now, locale)],
      ]
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="field min-w-64 flex-1">
          {t.tools.timestamp.input}
          <input value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} className="input font-mono" />
        </label>
        <button type="button" onClick={() => setInput(String(Math.floor(Date.now() / 1000)))} className="btn btn-secondary">
          {t.tools.timestamp.useNow}
        </button>
      </div>
      <p className="text-sm text-pencil">
        {t.tools.timestamp.now}
        {f.locale === "fr" ? " : " : ": "}
        <code className="figures font-mono text-graphite">{Math.floor(now / 1000)}</code>
      </p>
      {input.trim() && !date ? (
        <Verdict ok={false}>{t.tools.timestamp.invalid}</Verdict>
      ) : (
        <dl className="divide-y divide-rule rounded-lg border border-rule bg-sheet">
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2.5">
              <dt className="text-sm text-pencil">{label}</dt>
              <dd className="flex items-center gap-3">
                <code className="font-mono text-sm break-all first-letter:uppercase">{value}</code>
                <CopyButton text={value} />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
