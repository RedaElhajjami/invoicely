"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { InvoiceIcon, PlusIcon } from "@/components/icons";
import { StatusBadge } from "@/components/status-badge";
import { daysFromToday } from "@/lib/dates";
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
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                active
                  ? "border-night bg-night text-white"
                  : "border-rule bg-sheet text-pencil hover:border-pencil hover:text-graphite"
              }`}
            >
              {filter ? t.status[filter] : t.invoices.all}
              {all && (
                <span className={`figures text-xs ${active ? "text-highlighter" : "text-pencil/70"}`}>
                  {filter ? all.filter((inv) => inv.status === filter).length : all.length}
                </span>
              )}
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
        <EmptyState
          Icon={InvoiceIcon}
          title={
            status ? t.invoices.emptyFiltered(t.status[status].toLowerCase()) : t.invoices.emptyTitle
          }
          action={
            !status && (
              <Link href="/invoices/new" className="btn btn-primary">
                <PlusIcon size={16} />
                {t.invoices.newInvoice}
              </Link>
            )
          }
        >
          {!status && t.invoices.emptyText}
        </EmptyState>
      ) : (
        <div className="sheet overflow-x-auto">
          <table className="ledger">
            <thead>
              <tr>
                <th>{t.invoices.number}</th>
                <th className="hidden sm:table-cell">{t.common.client}</th>
                <th className="hidden sm:table-cell">{t.invoices.due}</th>
                <th className="hidden sm:table-cell">{t.invoices.status}</th>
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
                      className="figures font-bold whitespace-nowrap after:absolute after:inset-0 hover:text-ink"
                    >
                      {inv.number}
                    </Link>
                    {/* Mobile : client, statut et échéance sous le numéro (colonnes cachées) */}
                    <div className="mt-1 space-y-1.5 sm:hidden">
                      <p className="text-pencil">{inv.client?.name ?? t.common.deletedClient}</p>
                      <p className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={inv.status} />
                        <span
                          className={`figures text-xs ${
                            inv.status === "overdue" ? "font-semibold text-overdue" : "text-pencil"
                          }`}
                        >
                          {f.date(inv.due_date)}
                        </span>
                      </p>
                    </div>
                  </td>
                  <td className="hidden sm:table-cell">
                    <span className="flex items-center gap-3">
                      <Avatar name={inv.client?.name ?? "?"} size="sm" />
                      {inv.client?.name ?? <span className="text-pencil">{t.common.deletedClient}</span>}
                    </span>
                  </td>
                  <td
                    className={`figures hidden whitespace-nowrap sm:table-cell ${
                      inv.status === "overdue" ? "font-semibold text-overdue" : "text-pencil"
                    }`}
                  >
                    {f.date(inv.due_date)}
                    {(inv.status === "sent" || inv.status === "overdue") && (
                      <span className="block text-xs font-normal">
                        {t.invoices.dueRelative(daysFromToday(inv.due_date))}
                      </span>
                    )}
                  </td>
                  <td className="hidden sm:table-cell">
                    <StatusBadge status={inv.status} />
                  </td>
                  <td className="figures text-right align-top font-semibold whitespace-nowrap sm:align-middle">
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
    <dl className="sheet grid divide-rule sm:grid-cols-2 sm:divide-x">
      {[...byCurrency.entries()].map(([currency, sums]) => (
        <div key={currency} className="contents">
          <div className="p-5 sm:px-6">
            <dt className="text-sm font-semibold text-pencil">
              {t.invoices.totalPaid}
              {byCurrency.size > 1 ? ` (${currency})` : ""}
            </dt>
            <dd className="display mt-1 text-4xl font-bold text-paid">
              {f.moneyShort(sums.paid, currency)}
            </dd>
            <dd className="mt-1 text-sm text-pencil">{t.invoices.paidCount(sums.paidCount)}</dd>
          </div>
          <div className="p-5 sm:px-6">
            <dt className="text-sm font-semibold text-pencil">
              {t.invoices.toCollect}
              {byCurrency.size > 1 ? ` (${currency})` : ""}
            </dt>
            <dd className="display mt-1 text-4xl font-bold">
              <span className={sums.due > 0 ? "highlight" : ""}>{f.moneyShort(sums.due, currency)}</span>
            </dd>
            <dd className="mt-1 text-sm text-pencil">{t.invoices.toCollectHint}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}
