"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { daysFromToday } from "@/lib/dates";
import { useFormat, useT } from "@/lib/i18n/provider";
import type { InvoiceStatus, InvoiceSummary } from "@/lib/types";

const RANGE = 30; // jours de part et d'autre d'aujourd'hui
const LEVELS = 2; // deux hauteurs de cartes, pour qu'elles ne se chevauchent pas
const MIN_GAP = 13; // écart (en % de largeur) en dessous duquel on change de hauteur

const TONE: Partial<Record<InvoiceStatus, string>> = {
  paid: "text-paid",
  overdue: "text-overdue",
  sent: "text-ink",
};

type Point = { invoice: InvoiceSummary; day: number; x: number; level: number };

/** La date qui place la facture sur la frise : paiement si payée, sinon échéance. */
function anchor(invoice: InvoiceSummary): string {
  return invoice.status === "paid" && invoice.paid_at ? invoice.paid_at : invoice.due_date;
}

/**
 * Échéancier : les factures envoyées, en retard et payées, placées sur une ligne du temps
 * de 30 jours avant à 30 jours après aujourd'hui. Le passé est en pointillés.
 */
export function Timeline({ invoices }: { invoices: InvoiceSummary[] }) {
  const t = useT();
  const f = useFormat();
  const scroller = useRef<HTMLDivElement>(null);

  // Sur petit écran la frise défile : on la centre sur aujourd'hui
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);

  const points: Point[] = invoices
    .filter((inv) => inv.status in TONE)
    .map((invoice) => ({ invoice, day: daysFromToday(anchor(invoice)), x: 0, level: 0 }))
    .filter((p) => Math.abs(p.day) <= RANGE)
    .sort((a, b) => a.day - b.day);

  // Position horizontale (4 % à 96 % pour garder les cartes dans le cadre), puis la plus
  // basse des hauteurs libres : une carte ne recouvre jamais sa voisine de gauche
  const lastAt: number[] = Array(LEVELS).fill(-Infinity);
  for (const p of points) {
    p.x = 4 + ((p.day + RANGE) / (2 * RANGE)) * 92;
    const free = lastAt.findIndex((x) => p.x - x >= MIN_GAP);
    p.level = free === -1 ? lastAt.indexOf(Math.min(...lastAt)) : free;
    lastAt[p.level] = p.x;
  }

  const now = new Date();
  const tickDate = (offset: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    return f.date(d.toISOString(), "short").replace(/,? \d{4}$/, "");
  };

  return (
    <section aria-labelledby="timeline-title" className="sheet p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="timeline-title" className="text-lg font-bold">
          {t.dashboard.timeline}
        </h2>
        <p className="text-sm text-pencil">{t.dashboard.timelineHint}</p>
      </div>

      <div ref={scroller} className="-mx-5 mt-2 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
        <div className="relative h-60 min-w-[40rem]">
          {/* La ligne : pointillés pour le passé, trait plein pour l'avenir */}
          <div className="absolute top-40 left-0 h-0.5 w-1/2 bg-[repeating-linear-gradient(90deg,var(--color-pencil)_0_4px,transparent_4px_8px)]" />
          <div className="absolute top-40 right-0 h-0.5 w-1/2 bg-graphite" />
          <div className="absolute top-2 bottom-6 left-1/2 border-l-2 border-ink">
            <span className="absolute -bottom-1 left-0 -translate-x-1/2 translate-y-full rounded-full bg-ink px-2 py-0.5 text-xs font-bold whitespace-nowrap text-white">
              {t.dashboard.today}
            </span>
          </div>

          {[-RANGE, -RANGE / 2, RANGE / 2, RANGE].map((offset) => (
            <span
              key={offset}
              aria-hidden="true"
              className="absolute top-44 -translate-x-1/2 text-xs whitespace-nowrap text-pencil"
              style={{ left: `${4 + ((offset + RANGE) / (2 * RANGE)) * 92}%` }}
            >
              {tickDate(offset)}
            </span>
          ))}

          {points.length === 0 && (
            <p className="absolute inset-x-0 top-20 text-center text-pencil">
              {t.dashboard.timelineEmpty}
            </p>
          )}

          <ul>
            {points.map(({ invoice, x, level: lvl }) => {
              const top = 16 + lvl * 64; // px : une carte (≈ 55 px) plus un petit écart
              const status = t.status[invoice.status];
              return (
                <li
                  key={invoice.id}
                  className={`absolute flex -translate-x-1/2 flex-col items-center ${TONE[invoice.status]}`}
                  style={{ left: `${x}%`, top }}
                >
                  <Link
                    href={`/invoices/${invoice.id}`}
                    aria-label={t.dashboard.timelineItem(
                      invoice.client?.name ?? t.common.deletedClient,
                      f.money(invoice.total, invoice.currency),
                      status,
                      f.date(anchor(invoice), "long"),
                    )}
                    className="rounded-lg border-[1.5px] border-current bg-sheet px-2.5 py-1.5 text-center whitespace-nowrap shadow-[0_2px_0_currentColor] transition-transform hover:-translate-y-0.5 focus-visible:-translate-y-0.5"
                  >
                    <span className="display block text-base font-bold text-graphite">
                      {f.money(invoice.total, invoice.currency)}
                    </span>
                    <span className="block max-w-36 truncate text-xs font-semibold">
                      {invoice.client?.name ?? t.common.deletedClient}
                    </span>
                  </Link>
                  <span aria-hidden="true" className="w-0.5 bg-current" style={{ height: 160 - top - 61 }} />
                  <span
                    aria-hidden="true"
                    className="size-3 rounded-full border-2 border-sheet bg-current shadow-[0_0_0_1.5px_currentColor]"
                  />
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
