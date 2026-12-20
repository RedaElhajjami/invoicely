"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { STATUS_LABELS, StatusBadge } from "@/components/status-badge";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/money";
import type { InvoiceStatus, InvoiceSummary } from "@/lib/types";
import { SkeletonTable } from "@/components/skeleton";

const FILTERS: (InvoiceStatus | "")[] = ["", "draft", "sent", "overdue", "paid", "cancelled"];

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

export function InvoicesList() {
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

      <div role="group" aria-label="Filtrer par statut" className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => {
          const active = status === f;
          return (
            <button
              key={f || "all"}
              onClick={() => setStatus(f)}
              aria-pressed={active}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                active
                  ? "border-graphite bg-graphite text-white"
                  : "border-rule bg-sheet text-pencil hover:border-pencil hover:text-graphite"
              }`}
            >
              {f ? STATUS_LABELS[f] : "Toutes"}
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
        <SkeletonTable label="Chargement des factures" columns={4} />
      ) : invoices.length === 0 ? (
        <div className="sheet border-dashed p-12 text-center">
          <p className="font-semibold">
            {status ? `Aucune facture « ${STATUS_LABELS[status].toLowerCase()} »` : "Aucune facture pour l'instant"}
          </p>
          {!status && (
            <>
              <p className="mt-1 text-pencil">Créez un brouillon, vous pourrez le relire avant de l&apos;envoyer.</p>
              <Link href="/invoices/new" className="btn btn-primary mt-5">
                Nouvelle facture
              </Link>
            </>
          )}
        </div>
      ) : (
        <div className="sheet overflow-x-auto">
          <table className="ledger">
            <thead>
              <tr>
                <th>Numéro</th>
                <th>Client</th>
                <th>Échéance</th>
                <th>Statut</th>
                <th className="text-right">Total</th>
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
                  <td>{inv.client?.name ?? <span className="text-pencil">Client supprimé</span>}</td>
                  <td
                    className={`figures whitespace-nowrap ${
                      inv.status === "overdue" ? "font-semibold text-overdue" : "text-pencil"
                    }`}
                  >
                    {formatDate(inv.due_date)}
                  </td>
                  <td>
                    <StatusBadge status={inv.status} />
                  </td>
                  <td className="figures text-right font-semibold whitespace-nowrap">
                    {formatMoney(inv.total, inv.currency)}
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
      {[...byCurrency.entries()].map(([currency, t]) => (
        <div key={currency} className="contents">
          <div className="bg-sheet p-5">
            <dt className="text-sm text-pencil">Total payé{byCurrency.size > 1 ? ` (${currency})` : ""}</dt>
            <dd className="figures mt-1 text-2xl font-extrabold tracking-tight text-paid">
              {formatMoney(t.paid, currency)}
            </dd>
            <dd className="mt-1 text-xs text-pencil">
              {t.paidCount} facture{t.paidCount > 1 ? "s" : ""} payée{t.paidCount > 1 ? "s" : ""}
            </dd>
          </div>
          <div className="bg-sheet p-5">
            <dt className="text-sm text-pencil">Reste à encaisser{byCurrency.size > 1 ? ` (${currency})` : ""}</dt>
            <dd className="figures mt-1 text-2xl font-extrabold tracking-tight">
              {t.due > 0 ? <span className="highlight">{formatMoney(t.due, currency)}</span> : formatMoney(0, currency)}
            </dd>
            <dd className="mt-1 text-xs text-pencil">factures envoyées et en retard</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}
