import { Suspense } from "react";

import { PublicInvoiceView } from "./public-invoice";
import { SkeletonDocument } from "@/components/skeleton";

// Page publique : le client du freelancer y accède via un lien, sans compte
export default function PublicInvoicePage() {
  return (
    <main className="relative flex-1 px-4 py-8 sm:py-12">
      {/* Bande sombre derrière le haut de la facture */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-80 bg-night" />
      <div className="relative mx-auto max-w-3xl">
        <Suspense fallback={<SkeletonDocument />}>
          <PublicInvoiceView />
        </Suspense>
      </div>
    </main>
  );
}
