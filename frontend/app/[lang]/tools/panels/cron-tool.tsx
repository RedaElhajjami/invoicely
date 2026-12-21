"use client";

import { useMemo, useState } from "react";

import { INTL_LOCALE } from "@/lib/i18n/config";
import { useFormat, useT } from "@/lib/i18n/provider";
import { describeCron, nextRuns, parseCron } from "@/lib/tools/cron";

import { Verdict } from "./shared";

const EXAMPLES = ["0 9 * * 1", "*/15 * * * *", "30 8 * * 1-5", "0 0 1 * *", "0 */6 * * *"];

export function CronTool() {
  const t = useT();
  const f = useFormat();
  const [expression, setExpression] = useState("0 9 * * 1");
  const [now] = useState(() => new Date());

  const result = useMemo(() => {
    try {
      const cron = parseCron(expression);
      return {
        ok: true as const,
        text: describeCron(cron, t.tools.cron.words, INTL_LOCALE[f.locale]),
        runs: nextRuns(cron, now, 5),
      };
    } catch {
      return { ok: false as const };
    }
  }, [expression, t, f.locale, now]);

  const fields = expression.trim().split(/\s+/);

  return (
    <div className="space-y-6">
      <label className="field">
        {t.tools.cron.expression}
        <input
          value={expression}
          onChange={(e) => setExpression(e.target.value)}
          spellCheck={false}
          className="input !min-h-14 font-mono !text-2xl tracking-wide"
        />
      </label>

      {/* Chaque champ sous son nom, pour apprendre à lire une expression */}
      {fields.length === 5 && (
        <ol aria-hidden="true" className="grid grid-cols-5 gap-2 text-center">
          {fields.map((field, i) => (
            <li key={i} className="rounded-md border border-rule bg-sheet px-1 py-2">
              <code className="block font-mono text-lg font-bold">{field}</code>
              <span className="text-xs text-pencil">{t.tools.cron.fields[i]}</span>
            </li>
          ))}
        </ol>
      )}

      {result.ok ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[1.4fr_1fr]">
          <p className="display text-3xl leading-tight font-bold text-balance">{result.text}</p>
          <div>
            <h3 className="mb-2 text-sm font-semibold">{t.tools.cron.next}</h3>
            <ol className="space-y-1 text-sm">
              {result.runs.map((run) => (
                <li key={run.getTime()} className="flex gap-3">
                  <span className="figures first-letter:uppercase">{f.date(run.toISOString(), "full")}</span>
                  <span className="figures text-pencil">{f.date(run.toISOString(), "time")}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      ) : (
        <Verdict ok={false}>{t.tools.cron.invalid}</Verdict>
      )}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-pencil">{t.tools.cron.examples}</span>
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => setExpression(example)}
            className="rounded-md border border-rule bg-sheet px-2 py-1 font-mono hover:border-ink hover:text-ink"
          >
            {example}
          </button>
        ))}
      </div>
    </div>
  );
}
