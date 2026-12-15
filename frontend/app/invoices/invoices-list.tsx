"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { STATUS_LABELS, StatusBadge } from "@/components/status-badge";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/money";
import type { InvoiceStatus, InvoiceSummary } from "@/lib/types";

const FILTERS: (InvoiceStatus | "")[] = ["", "draft", "sent", "overdue", "paid", "cancelled"];

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

export function InvoicesList() {
  const [status, setStatus] = useState<InvoiceStatus | "">("");
  const [invoices, setInvoices] = useState<InvoiceSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const query = status ? `?status=${status}` : "";
    apiFetch<InvoiceSummary[]>(`/invoices${query}`)
      .then((data) => {
        setInvoices(data);
        setError(null);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [status]);

  return (
    <div className="space-y-5">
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
        <p className="text-pencil">Chargement des factures…</p>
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
