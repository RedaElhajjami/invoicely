"use client";

import type { ReactNode } from "react";

import { useFormat, useT } from "@/lib/i18n/provider";
import type { InvoiceStatus, PublicInvoice } from "@/lib/types";

/** Champs communs à une facture privée (Invoice) et publique (PublicInvoice). */
export type DocumentInvoice = {
  number: string;
  status: InvoiceStatus;
  issue_date: string;
  due_date: string;
  currency: string;
  subtotal: number;
  tax_rate: number;
  discount: number;
  total: number;
  paid_at: string | null;
  client: { name: string; company?: string | null; email?: string } | null;
  items: { description: string; quantity: string; unit_price: number; amount: number }[];
  issuer?: PublicInvoice["issuer"];
};

/**
 * La facture telle qu'une feuille de papier : utilisée dans l'app et sur la page publique.
 * Le total est surligné tant qu'il reste à encaisser ; un tampon marque les factures payées.
 */
export function InvoiceDocument({
  invoice,
  footer,
}: {
  invoice: DocumentInvoice;
  footer?: ReactNode;
}) {
  const t = useT();
  const f = useFormat();
  const money = (cents: number) => f.money(cents, invoice.currency);
  const longDate = (iso: string) => f.date(iso, "long");
  const tax = invoice.total - (invoice.subtotal - invoice.discount);
  const toCollect = invoice.status === "sent" || invoice.status === "overdue";
  const issuer = invoice.issuer;
  const issuerName = issuer ? (issuer.company ?? issuer.full_name ?? "") : null;

  return (
    <article className="document relative overflow-hidden px-6 py-8 text-sm sm:px-12 sm:py-12">
      <header className="flex flex-wrap items-start justify-between gap-6">
        <div>
          {issuer?.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element -- logo hébergé sur Supabase Storage
            <img src={issuer.logo_url} alt="" className="mb-3 h-12 w-auto" />
          )}
          {issuerName && <p className="text-base font-bold">{issuerName}</p>}
          {issuer?.company && issuer.full_name && <p className="text-pencil">{issuer.full_name}</p>}
          {issuer?.address && <p className="whitespace-pre-line text-pencil">{issuer.address}</p>}
        </div>
        <div className="sm:text-right">
          <p className="text-pencil">{t.document.invoice}</p>
          <h1 className="figures text-3xl font-black tracking-[-0.03em]">{invoice.number}</h1>
        </div>
      </header>

      <dl className="mt-10 grid gap-6 border-y border-rule py-5 sm:grid-cols-3">
        <div>
          <dt className="text-pencil">{t.document.billedTo}</dt>
          <dd className="mt-1 font-semibold">{invoice.client?.name ?? t.common.deletedClient}</dd>
          {invoice.client?.company && <dd>{invoice.client.company}</dd>}
          {invoice.client?.email && <dd className="text-pencil">{invoice.client.email}</dd>}
        </div>
        <div>
          <dt className="text-pencil">{t.document.issuedOn}</dt>
          <dd className="figures mt-1 font-semibold">{longDate(invoice.issue_date)}</dd>
        </div>
        <div>
          <dt className="text-pencil">{t.document.dueBy}</dt>
          <dd
            className={`figures mt-1 font-semibold ${invoice.status === "overdue" ? "text-overdue" : ""}`}
          >
            {longDate(invoice.due_date)}
          </dd>
        </div>
      </dl>

      <div className="mt-8 overflow-x-auto">
        <table className="ledger ledger-flush">
          <thead>
            <tr>
              <th>{t.invoiceForm.description}</th>
              <th className="hidden text-right sm:table-cell">{t.document.qty}</th>
              <th className="hidden text-right sm:table-cell">{t.invoiceForm.unitPrice}</th>
              <th className="text-right">{t.invoiceForm.amount}</th>
            </tr>
          </thead>
          <tbody className="figures">
            {invoice.items.map((item, i) => (
              <tr key={i}>
                <td>
                  {item.description}
                  <span className="block text-pencil sm:hidden">
                    {f.number(Number(item.quantity))} × {money(item.unit_price)}
                  </span>
                </td>
                <td className="hidden text-right sm:table-cell">
                  {f.number(Number(item.quantity))}
                </td>
                <td className="hidden text-right whitespace-nowrap sm:table-cell">
                  {money(item.unit_price)}
                </td>
                <td className="text-right font-semibold whitespace-nowrap">{money(item.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="relative mt-6 flex flex-col-reverse gap-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-h-16">
          {invoice.status === "paid" && (
            <div className="stamp text-3xl" role="img" aria-label={t.document.paidLabel}>
              {t.document.paidStamp}
              {invoice.paid_at && (
                <span className="mt-1 text-[0.4em] font-bold tracking-normal">
                  {t.document.paidOn(longDate(invoice.paid_at))}
                </span>
              )}
            </div>
          )}
          {invoice.status === "cancelled" && (
            <div className="stamp text-3xl text-pencil" role="img" aria-label={t.document.cancelledLabel}>
              {t.document.cancelledStamp}
            </div>
          )}
        </div>

        <dl className="figures w-full space-y-2 sm:max-w-72">
          <div className="flex justify-between">
            <dt className="text-pencil">{t.invoiceForm.subtotal}</dt>
            <dd>{money(invoice.subtotal)}</dd>
          </div>
          {invoice.discount > 0 && (
            <div className="flex justify-between">
              <dt className="text-pencil">{t.invoiceForm.discount}</dt>
              <dd>− {money(invoice.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-pencil">{t.document.vat(f.number(invoice.tax_rate / 100))}</dt>
            <dd>{money(tax)}</dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-graphite pt-3">
            <dt className="font-semibold">{toCollect ? t.document.totalDue : t.common.total}</dt>
            <dd className="text-2xl font-black tracking-tight">
              <span className={toCollect ? "highlight" : ""}>{money(invoice.total)}</span>
            </dd>
          </div>
        </dl>
      </div>

      {footer && <footer className="mt-10 border-t border-rule pt-6">{footer}</footer>}
    </article>
  );
}
