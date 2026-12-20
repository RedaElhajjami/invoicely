"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/page-header";
import { apiFetch } from "@/lib/api";
import type { Invoice } from "@/lib/types";

import { InvoiceForm } from "../../invoice-form";
import { SkeletonForm } from "@/components/skeleton";

export function EditInvoice() {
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
  if (!invoice) return <SkeletonForm label="Chargement de la facture" />;
  if (invoice.status !== "draft") {
    return (
      <div className="sheet max-w-lg p-6">
        <p className="font-semibold">Cette facture n&apos;est plus modifiable</p>
        <p className="mt-1 text-pencil">Seul un brouillon peut être modifié. Elle a déjà été envoyée.</p>
        <Link href={`/invoices/${invoice.id}`} className="btn btn-secondary mt-4">
          Voir la facture
        </Link>
      </div>
    );
  }
  return (
    <>
      <PageHeader title={<span className="figures">Modifier {invoice.number}</span>} />
      <InvoiceForm initial={invoice} />
    </>
  );
}
