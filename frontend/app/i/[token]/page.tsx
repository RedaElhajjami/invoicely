import { Suspense } from "react";

import { PublicInvoiceView } from "./public-invoice";

// Page publique : le client du freelancer y accède via un lien, sans compte
export default function PublicInvoicePage() {
  return (
    <main className="flex-1 px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <Suspense fallback={<p className="text-center text-pencil">Chargement de la facture…</p>}>
          <PublicInvoiceView />
        </Suspense>
      </div>
    </main>
  );
}
