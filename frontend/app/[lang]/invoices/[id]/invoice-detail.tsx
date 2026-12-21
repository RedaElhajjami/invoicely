"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ArrowLeftIcon } from "@/components/icons";
import { InvoiceDocument } from "@/components/invoice-document";
import { StatusBadge } from "@/components/status-badge";
import { apiFetch, openProtectedFile } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";
import type { Invoice } from "@/lib/types";
import { SkeletonDocument } from "@/components/skeleton";

export function InvoiceDetail() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Invoice>(`/invoices/${id}`)
      .then(setInvoice)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [id]);

  async function cancel() {
    if (!window.confirm(t.invoiceDetail.confirmCancel)) return;
    try {
      setInvoice(await apiFetch<Invoice>(`/invoices/${id}/cancel`, { method: "POST" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function remove() {
    if (!window.confirm(t.invoiceDetail.confirmDelete)) return;
    try {
      await apiFetch<void>(`/invoices/${id}`, { method: "DELETE" });
      router.push("/invoices");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function send() {
    if (!invoice) return;
    const to = invoice.client?.email ?? t.invoiceDetail.theClient;
    const again = invoice.status !== "draft";
    if (!window.confirm(again ? t.invoiceDetail.confirmResend(to) : t.invoiceDetail.confirmSend(to))) {
      return;
    }
    setSending(true);
    setError(null);
    try {
      setInvoice(await apiFetch<Invoice>(`/invoices/${id}/send`, { method: "POST" }));
      setNotice(t.invoiceDetail.sent(to));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  }

  async function openPdf() {
    try {
      await openProtectedFile(`/invoices/${id}/pdf`, t.invoiceDetail.downloadFailed);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function copyPublicLink() {
    if (!invoice) return;
    await navigator.clipboard.writeText(`${window.location.origin}/i/${invoice.public_token}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (error) {
    return (
      <p role="alert" className="error-text">
        {error}
      </p>
    );
  }
  if (!invoice) return <SkeletonDocument />;

  const isDraft = invoice.status === "draft";
  const canSend = isDraft || invoice.status === "sent" || invoice.status === "overdue";
  const canCancel = invoice.status !== "paid" && invoice.status !== "cancelled";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Link
          href="/invoices"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-pencil hover:text-graphite"
        >
          <ArrowLeftIcon size={16} />
          {t.invoiceDetail.back}
        </Link>
        <StatusBadge status={invoice.status} />
        <div className="ml-auto flex flex-wrap gap-2">
          {canCancel && (
            <button onClick={cancel} className="btn btn-quiet btn-sm">
              {t.invoiceDetail.cancelInvoice}
            </button>
          )}
          {isDraft && (
            <button onClick={remove} className="btn btn-danger btn-sm">
              {t.common.delete}
            </button>
          )}
          <button onClick={openPdf} className="btn btn-secondary btn-sm">
            {t.invoiceDetail.openPdf}
          </button>
          {!isDraft && (
            <button onClick={copyPublicLink} className="btn btn-secondary btn-sm" aria-live="polite">
              {copied ? t.invoiceDetail.copied : t.invoiceDetail.copyLink}
            </button>
          )}
          {isDraft && (
            <Link href={`/invoices/${invoice.id}/edit`} className="btn btn-secondary btn-sm">
              {t.invoiceDetail.editDraft}
            </Link>
          )}
          {canSend && (
            <button
              onClick={send}
              disabled={sending}
              className={`btn btn-sm ${isDraft ? "btn-primary" : "btn-secondary"}`}
            >
              {sending ? t.invoiceDetail.sending : isDraft ? t.invoiceDetail.send : t.invoiceDetail.resend}
            </button>
          )}
        </div>
      </div>

      {notice && (
        <p role="status" className="text-sm font-semibold text-paid">
          {notice}
        </p>
      )}

      <InvoiceDocument invoice={invoice} />
    </div>
  );
}
