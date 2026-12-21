"use client";

import { useFormat, useT } from "@/lib/i18n/provider";
import type { MonthlyRevenue } from "@/lib/types";

const PLOT_HEIGHT = 176; // px


/** Graduation « ronde » de l'axe : 1, 2 ou 5 × 10^n, pour 3 ou 4 lignes au maximum. */
function niceStep(max: number): number {
  const raw = max / 3;
  const power = 10 ** Math.floor(Math.log10(raw));
  const factor = [1, 2, 5, 10].find((f) => f * power >= raw) ?? 10;
  return factor * power;
}


/**
 * Total encaissé mois par mois (12 derniers mois), en colonnes.
 * Une seule série par devise : pas de légende, le titre dit ce qui est tracé.
 */
export function RevenueChart({ data }: { data: MonthlyRevenue }) {
  const t = useT();
  const f = useFormat();
  const { currency, months } = data;
  /** "2026-12" -> "déc." / "Dec" ; avec l'année pour le tableau : "décembre 2026" */
  const monthLabel = (month: string, long = false) =>
    f.date(`${month}-01`, long ? "monthYear" : "month");
  const compactMoney = (cents: number) => f.moneyCompact(cents, currency);
  const formatMoney = (cents: number) => f.money(cents, currency);
  const total = months.reduce((sum, m) => sum + m.paid, 0);
  const max = Math.max(...months.map((m) => m.paid));
  const step = max > 0 ? niceStep(max) : 1;
  const top = max > 0 ? Math.ceil(max / step) * step : 1;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const best = months.findIndex((m) => m.paid === max && max > 0);
  const current = months.length - 1;

  return (
    <section aria-labelledby={`revenue-${currency}`} className="sheet p-6">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={`revenue-${currency}`} className="text-lg font-bold">
          {t.chart.title}{" "}
          <span className="font-semibold text-pencil">({currency})</span>
        </h2>
        <p className="figures text-sm text-pencil">
          {t.chart.last12} :{" "}
          <span className="font-semibold text-graphite">{formatMoney(total)}</span>
        </p>
      </div>

      {total === 0 ? (
        <p className="text-pencil">{t.chart.empty}</p>
      ) : (
        <div className="flex gap-3" aria-hidden="true">
          {/* Axe des montants */}
          <div className="relative w-14 shrink-0" style={{ height: PLOT_HEIGHT }}>
            {ticks.map((tick) => (
              <span
                key={tick}
                className="figures absolute right-0 -translate-y-1/2 text-xs text-pencil"
                style={{ bottom: `${(tick / top) * 100}%` }}
              >
                {compactMoney(tick)}
              </span>
            ))}
          </div>

          <div className="min-w-0 flex-1">
            <div className="relative" style={{ height: PLOT_HEIGHT }}>
              {/* Lignes de repère discrètes */}
              {ticks.map((tick) => (
                <div
                  key={tick}
                  className={`absolute inset-x-0 h-px ${tick === 0 ? "bg-pencil/50" : "bg-rule"}`}
                  style={{ bottom: `${(tick / top) * 100}%` }}
                />
              ))}

              <div className="absolute inset-0 grid grid-cols-12 gap-0.5">
                {months.map((m, i) => {
                  const height = (m.paid / top) * 100;
                  const showValue = m.paid > 0 && (i === best || i === current);
                  return (
                    <div
                      key={m.month}
                      tabIndex={0}
                      className="group relative flex items-end justify-center outline-none"
                    >
                      {/* Zone de survol = toute la colonne, plus large que la barre */}
                      {m.paid > 0 && (
                        <div
                          className="w-full max-w-6 rounded-t bg-ink transition-colors group-hover:bg-ink-deep group-focus-visible:bg-ink-deep"
                          style={{ height: `${height}%` }}
                        />
                      )}
                      {showValue && (
                        <span
                          className="figures absolute whitespace-nowrap text-xs font-semibold text-graphite group-hover:invisible"
                          style={{ bottom: `calc(${height}% + 4px)` }}
                        >
                          {compactMoney(m.paid)}
                        </span>
                      )}
                      <div
                        role="tooltip"
                        className={`pointer-events-none invisible absolute z-10 whitespace-nowrap rounded-md ${
                          // Bords du graphique : l'infobulle reste dans l'écran (mobile)
                          i < 2 ? "left-0" : i > 9 ? "right-0" : ""
                        } border border-rule bg-sheet px-3 py-2 text-sm shadow-sheet group-hover:visible group-focus-visible:visible`}
                        style={{ bottom: `calc(${height}% + 8px)` }}
                      >
                        <span className="block text-xs text-pencil">{monthLabel(m.month, true)}</span>
                        <span className="figures font-bold">{formatMoney(m.paid)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Mois */}
            <div className="mt-2 grid grid-cols-12 gap-0.5">
              {months.map((m, i) => (
                <span
                  key={m.month}
                  className={`text-center text-xs ${i === current ? "font-semibold text-graphite" : "text-pencil"} ${
                    i % 2 === 1 && i !== current ? "max-sm:invisible" : ""
                  }`}
                >
                  {monthLabel(m.month)}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Vue tableau : les mêmes chiffres, lisibles par les lecteurs d'écran */}
      <details className="mt-5 text-sm">
        <summary className="cursor-pointer font-semibold text-pencil hover:text-graphite">
          {t.chart.showTable}
        </summary>
        <table className="ledger ledger-flush mt-3">
          <thead>
            <tr>
              <th>{t.chart.month}</th>
              <th className="text-right">{t.chart.paid}</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.month}>
                <td className="capitalize">{monthLabel(m.month, true)}</td>
                <td className="figures text-right">{formatMoney(m.paid)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
