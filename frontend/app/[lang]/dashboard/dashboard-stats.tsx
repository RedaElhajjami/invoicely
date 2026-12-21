"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { RevenueChart } from "@/components/revenue-chart";
import { StatusBadge } from "@/components/status-badge";
import { apiFetch } from "@/lib/api";
import { useFormat, useT } from "@/lib/i18n/provider";
import type { DashboardStats } from "@/lib/types";
import { SkeletonStats } from "@/components/skeleton";

export function DashboardStatsView() {
  const t = useT();
  const f = useFormat();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<DashboardStats>("/dashboard/stats")
      .then(setStats)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  if (error) {
    return (
      <p role="alert" className="error-text">
        {error}
      </p>
    );
  }
  if (!stats) return <SkeletonStats />;

  const totals = stats.totals.length
    ? stats.totals
    : [{ currency: "EUR", invoiced: 0, paid: 0, pending: 0, overdue: 0 }];

  return (
    <div className="space-y-10">
      {totals.map((tot) => (
        <section key={tot.currency} aria-label={t.dashboard.amountsIn(tot.currency)}>
          {stats.totals.length > 1 && (
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-pencil">
              {tot.currency}
            </h2>
          )}
          <dl className="grid gap-px overflow-hidden rounded border border-rule bg-rule sm:grid-cols-4">
            <Figure label={t.dashboard.invoiced} value={f.money(tot.invoiced, tot.currency)} />
            <Figure label={t.dashboard.paid} value={f.money(tot.paid, tot.currency)} tone="text-paid" />
            <Figure
              label={t.dashboard.pending}
              value={f.money(tot.pending, tot.currency)}
              highlight={tot.pending > 0}
              hint={t.dashboard.invoiceCount(stats.counts.sent)}
            />
            <Figure
              label={t.dashboard.overdue}
              value={f.money(tot.overdue, tot.currency)}
              tone={tot.overdue > 0 ? "text-overdue" : undefined}
              hint={t.dashboard.invoiceCount(stats.counts.overdue)}
            />
          </dl>
        </section>
      ))}

      {(stats.monthly ?? []).map((m) => (
        <RevenueChart key={m.currency} data={m} />
      ))}

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">{t.dashboard.recent}</h2>
          <Link href="/invoices" className="text-sm font-semibold text-ink hover:text-ink-deep">
            {t.common.seeAll}
          </Link>
        </div>
        {stats.recent.length === 0 ? (
          <p className="text-pencil">{t.dashboard.noInvoices}</p>
        ) : (
          <table className="ledger ledger-flush">
            <thead>
              <tr>
                <th>{t.invoices.number}</th>
                <th>{t.common.client}</th>
                <th>{t.invoices.status}</th>
                <th className="text-right">{t.common.total}</th>
              </tr>
            </thead>
            <tbody>
              {stats.recent.map((inv) => (
                <tr key={inv.id}>
                  <td className="font-semibold">
                    <Link href={`/invoices/${inv.id}`} className="hover:text-ink">
                      {inv.number}
                    </Link>
                  </td>
                  <td>{inv.client?.name ?? "—"}</td>
                  <td>
                    <StatusBadge status={inv.status} />
                  </td>
                  <td className="figures text-right">{f.money(inv.total, inv.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function Figure({
  label,
  value,
  tone,
  highlight,
  hint,
}: {
  label: string;
  value: string;
  tone?: string;
  highlight?: boolean;
  hint?: string;
}) {
  return (
    <div className="bg-sheet p-5">
      <dt className="text-sm text-pencil">{label}</dt>
      <dd className={`figures mt-1 text-2xl font-extrabold tracking-tight ${tone ?? ""}`}>
        {highlight ? <span className="highlight">{value}</span> : value}
      </dd>
      {hint && <dd className="mt-1 text-xs text-pencil">{hint}</dd>}
    </div>
  );
}
