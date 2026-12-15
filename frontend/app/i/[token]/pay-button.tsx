"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

import type { InvoiceStatus } from "@/lib/types";

const API = process.env.NEXT_PUBLIC_API_URL;

type Props = {
  token: string;
  status: InvoiceStatus;
  className?: string;
};

/**
 * Bouton « Payer » : crée une session Stripe Checkout puis redirige le client vers Stripe.
 * Au retour (?paid=1), affiche un message en attendant la confirmation du webhook.
 */
export function PayButton({ token, status, className }: Props) {
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === "paid") return null;

  if (searchParams.get("paid") === "1") {
    return (
      <p className="text-sm text-paid">
        Paiement reçu, merci ! La facture sera marquée payée dans quelques secondes.
      </p>
    );
  }

  if (status !== "sent" && status !== "overdue") return null;

  async function pay() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API}/public/invoices/${token}/checkout`, { method: "POST" });
      const body = (await res.json()) as { url?: string; detail?: string };
      if (!res.ok || !body.url) {
        throw new Error(body.detail ?? "Paiement impossible pour le moment");
      }
      window.location.href = body.url; // page de paiement sécurisée Stripe
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        onClick={pay}
        disabled={loading}
        className={
          className ??
          "rounded-md bg-black px-6 py-2 text-sm font-medium text-white disabled:opacity-50"
        }
      >
        {loading ? "Redirection vers Stripe…" : "Payer"}
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
