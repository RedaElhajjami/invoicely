"use client";

import { useFormat, useT } from "@/lib/i18n/provider";

// Facture d'exemple (contenu fictif) affichée sur l'accueil et la connexion.
const AMOUNTS = [180000, 72000, 45000];
const SUBTOTAL = AMOUNTS.reduce((sum, amount) => sum + amount, 0);
const TAX = Math.round(SUBTOTAL * 0.2);

export function SampleInvoice({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const f = useFormat();
  return (
    <div
      className={`document w-full text-graphite ${compact ? "p-6 text-[13px]" : "p-8 text-sm"}`}
      aria-label={t.sample.label}
      role="img"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-bold">{t.sample.issuerName}</p>
          <p className="text-pencil">{t.sample.issuerJob}</p>
        </div>
        <div className="text-right">
          <p className="text-pencil">{t.document.invoice}</p>
          <p className="figures font-bold">INV-2026-0042</p>
        </div>
      </div>

      <div className="mt-6 flex justify-between gap-4 border-t border-rule pt-4">
        <div>
          <p className="text-pencil">{t.document.billedTo}</p>
          <p className="font-semibold">Boulangerie Atlas</p>
        </div>
        <div className="text-right">
          <p className="text-pencil">{t.document.dueBy}</p>
          <p className="figures font-semibold">{t.sample.dueDate}</p>
        </div>
      </div>

      <table className="mt-6 w-full">
        <tbody>
          {AMOUNTS.map((amount, i) => (
            <tr key={i} className="border-b border-rule">
              <td className="py-2 pr-4">{t.sample.items[i]}</td>
              <td className="figures py-2 text-right whitespace-nowrap">
                {f.money(amount)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-5 flex items-end justify-between gap-4">
        <div className={`stamp stamp-in ${compact ? "text-xl" : "text-2xl sm:text-3xl"}`} aria-hidden="true">
          {t.document.paidStamp}
          <span className="mt-1 text-[0.4em] font-bold tracking-normal">{t.sample.paidOn}</span>
        </div>
        <dl className="figures w-full max-w-60 space-y-1">
          <div className="flex justify-between text-pencil">
            <dt>{t.document.vat(f.number(20))}</dt>
            <dd>{f.money(TAX)}</dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-graphite pt-2">
            <dt className="font-semibold">{t.common.total}</dt>
            <dd className={`font-extrabold ${compact ? "text-xl" : "text-2xl"}`}>
              <span className="highlight">{f.money(SUBTOTAL + TAX)}</span>
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
