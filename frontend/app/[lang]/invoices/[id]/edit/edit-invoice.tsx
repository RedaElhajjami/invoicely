"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/page-header";
import { apiFetch } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";
import type { Invoice } from "@/lib/types";

import { InvoiceForm } from "../../invoice-form";
import { SkeletonForm } from "@/components/skeleton";

export function EditInvoice() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Invoice>(`/invoices/${id}`)
      .then(setInvoice)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [id]);

  if (error) {
    return (
      <p role="alert" className="error-text">
        {error}
      </p>
    );
  }
  if (!invoice) return <SkeletonForm label={t.invoiceForm.loadingInvoice} />;
  if (invoice.status !== "draft") {
    return (
      <div className="sheet max-w-lg p-6">
        <p className="font-semibold">{t.invoiceForm.notEditable}</p>
        <p className="mt-1 text-pencil">{t.invoiceForm.notEditableText}</p>
        <Link href={`/invoices/${invoice.id}`} className="btn btn-secondary mt-4">
          {t.invoiceForm.viewInvoice}
        </Link>
      </div>
    );
  }
  return (
    <>
      <PageHeader title={<span className="figures">{t.invoiceForm.editTitle(invoice.number)}</span>} />
      <InvoiceForm initial={invoice} />
    </>
  );
}
