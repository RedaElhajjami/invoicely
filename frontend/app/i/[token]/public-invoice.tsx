"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { InvoiceDocument } from "@/components/invoice-document";
import { Logo } from "@/components/logo";
import type { PublicInvoice } from "@/lib/types";

import { PayButton } from "./pay-button";
import { SkeletonDocument } from "@/components/skeleton";

const API = process.env.NEXT_PUBLIC_API_URL;

export function PublicInvoiceView() {
  const { token } = useParams<{ token: string }>();
  const [invoice, setInvoice] = useState<PublicInvoice | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    fetch(`${API}/public/invoices/${token}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        setInvoice((await res.json()) as PublicInvoice);
      })
      .catch(() => setNotFound(true));
  }, [token]);

  if (notFound) {
    return (
      <div className="sheet mx-auto max-w-md p-8 text-center">
        <p className="text-lg font-bold">Facture introuvable</p>
        <p className="mt-2 text-pencil">
          Le lien est incomplet ou la facture a été retirée. Demandez un nouveau lien à la personne
          qui vous l&apos;a envoyée.
        </p>
      </div>
    );
  }
  if (!invoice) return <SkeletonDocument />;

  return (
    <div className="space-y-8">
      <InvoiceDocument
        invoice={invoice}
        footer={
          <div className="flex flex-wrap items-center justify-end gap-3">
            <a
              href={`${API}/public/invoices/${token}/pdf`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary"
            >
              Télécharger le PDF
            </a>
            <PayButton token={token} status={invoice.status} className="btn btn-primary btn-lg" />
          </div>
        }
      />
      <p className="flex items-center justify-center gap-2 text-sm text-pencil">
        Facture envoyée avec <Logo />
      </p>
    </div>
  );
}
