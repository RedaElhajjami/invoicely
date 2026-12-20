"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { RevenueChart } from "@/components/revenue-chart";
import { StatusBadge } from "@/components/status-badge";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/money";
import type { DashboardStats } from "@/lib/types";
import { SkeletonStats } from "@/components/skeleton";

export function DashboardStatsView() {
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
      {totals.map((t) => (
        <section key={t.currency} aria-label={`Montants en ${t.currency}`}>
          {stats.totals.length > 1 && (
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-pencil">
              {t.currency}
            </h2>
          )}
          <dl className="grid gap-px overflow-hidden rounded border border-rule bg-rule sm:grid-cols-4">
            <Figure label="Facturé" value={formatMoney(t.invoiced, t.currency)} />
            <Figure label="Encaissé" value={formatMoney(t.paid, t.currency)} tone="text-paid" />
            <Figure
              label="En attente"
              value={formatMoney(t.pending, t.currency)}
              highlight={t.pending > 0}
              hint={`${stats.counts.sent} facture${stats.counts.sent > 1 ? "s" : ""}`}
            />
            <Figure
              label="En retard"
              value={formatMoney(t.overdue, t.currency)}
              tone={t.overdue > 0 ? "text-overdue" : undefined}
              hint={`${stats.counts.overdue} facture${stats.counts.overdue > 1 ? "s" : ""}`}
            />
          </dl>
        </section>
      ))}

      {(stats.monthly ?? []).map((m) => (
        <RevenueChart key={m.currency} data={m} />
      ))}

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Dernières factures</h2>
          <Link href="/invoices" className="text-sm font-semibold text-ink hover:text-ink-deep">
            Tout voir
          </Link>
        </div>
        {stats.recent.length === 0 ? (
          <p className="text-pencil">Aucune facture pour l&apos;instant.</p>
        ) : (
          <table className="ledger ledger-flush">
            <thead>
              <tr>
                <th>Numéro</th>
                <th>Client</th>
                <th>Statut</th>
                <th className="text-right">Total</th>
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
                  <td className="figures text-right">{formatMoney(inv.total, inv.currency)}</td>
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
