"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { StatusBadge } from "@/components/status-badge";
import { apiFetch } from "@/lib/api";
import { useFormat, useT } from "@/lib/i18n/provider";
import type { InvoiceStatus, InvoiceSummary } from "@/lib/types";
import { SkeletonTable } from "@/components/skeleton";

const FILTERS: (InvoiceStatus | "")[] = ["", "draft", "sent", "overdue", "paid", "cancelled"];

export function InvoicesList() {
  const t = useT();
  const f = useFormat();
  const [status, setStatus] = useState<InvoiceStatus | "">("");
  const [all, setAll] = useState<InvoiceSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // On charge toutes les factures une fois : le filtre et les totaux se calculent ici
  useEffect(() => {
    apiFetch<InvoiceSummary[]>("/invoices")
      .then(setAll)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const invoices = all && (status ? all.filter((inv) => inv.status === status) : all);

  return (
    <div className="space-y-5">
      {all && all.length > 0 && <InvoiceTotals invoices={all} />}

      <div role="group" aria-label={t.invoices.filterLabel} className="flex flex-wrap gap-1.5">
        {FILTERS.map((filter) => {
          const active = status === filter;
          return (
            <button
              key={filter || "all"}
              onClick={() => setStatus(filter)}
              aria-pressed={active}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                active
                  ? "border-graphite bg-graphite text-white"
                  : "border-rule bg-sheet text-pencil hover:border-pencil hover:text-graphite"
              }`}
            >
              {filter ? t.status[filter] : t.invoices.all}
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}

      {invoices === null ? (
        <SkeletonTable label={t.invoices.loading} columns={4} />
      ) : invoices.length === 0 ? (
        <div className="sheet border-dashed p-12 text-center">
          <p className="font-semibold">
            {status
              ? t.invoices.emptyFiltered(t.status[status].toLowerCase())
              : t.invoices.emptyTitle}
          </p>
          {!status && (
            <>
              <p className="mt-1 text-pencil">{t.invoices.emptyText}</p>
              <Link href="/invoices/new" className="btn btn-primary mt-5">
                {t.invoices.newInvoice}
              </Link>
            </>
          )}
        </div>
      ) : (
        <div className="sheet overflow-x-auto">
          <table className="ledger">
            <thead>
              <tr>
                <th>{t.invoices.number}</th>
                <th>{t.common.client}</th>
                <th>{t.invoices.due}</th>
                <th>{t.invoices.status}</th>
                <th className="text-right">{t.common.total}</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="relative transition-colors hover:bg-paper/60">
                  <td>
                    {/* Le lien couvre toute la ligne */}
                    <Link
                      href={`/invoices/${inv.id}`}
                      className="figures font-bold after:absolute after:inset-0 hover:text-ink"
                    >
                      {inv.number}
                    </Link>
                  </td>
                  <td>{inv.client?.name ?? <span className="text-pencil">{t.common.deletedClient}</span>}</td>
                  <td
                    className={`figures whitespace-nowrap ${
                      inv.status === "overdue" ? "font-semibold text-overdue" : "text-pencil"
                    }`}
                  >
                    {f.date(inv.due_date)}
                  </td>
                  <td>
                    <StatusBadge status={inv.status} />
                  </td>
                  <td className="figures text-right font-semibold whitespace-nowrap">
                    {f.money(inv.total, inv.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Total payé et reste à encaisser sur toutes les factures, par devise (jamais additionnées). */
function InvoiceTotals({ invoices }: { invoices: InvoiceSummary[] }) {
  const t = useT();
  const f = useFormat();
  const byCurrency = new Map<string, { paid: number; due: number; paidCount: number }>();
  for (const inv of invoices) {
    const t = byCurrency.get(inv.currency) ?? { paid: 0, due: 0, paidCount: 0 };
    if (inv.status === "paid") {
      t.paid += inv.total;
      t.paidCount += 1;
    } else if (inv.status === "sent" || inv.status === "overdue") {
      t.due += inv.total;
    }
    byCurrency.set(inv.currency, t);
  }

  return (
    <dl className="grid gap-px overflow-hidden rounded border border-rule bg-rule sm:grid-cols-2">
      {[...byCurrency.entries()].map(([currency, sums]) => (
        <div key={currency} className="contents">
          <div className="bg-sheet p-5">
            <dt className="text-sm text-pencil">{t.invoices.totalPaid}{byCurrency.size > 1 ? ` (${currency})` : ""}</dt>
            <dd className="figures mt-1 text-2xl font-extrabold tracking-tight text-paid">
              {f.money(sums.paid, currency)}
            </dd>
            <dd className="mt-1 text-xs text-pencil">
              {t.invoices.paidCount(sums.paidCount)}
            </dd>
          </div>
          <div className="bg-sheet p-5">
            <dt className="text-sm text-pencil">{t.invoices.toCollect}{byCurrency.size > 1 ? ` (${currency})` : ""}</dt>
            <dd className="figures mt-1 text-2xl font-extrabold tracking-tight">
              {sums.due > 0 ? (
                <span className="highlight">{f.money(sums.due, currency)}</span>
              ) : (
                f.money(0, currency)
              )}
            </dd>
            <dd className="mt-1 text-xs text-pencil">{t.invoices.toCollectHint}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}
