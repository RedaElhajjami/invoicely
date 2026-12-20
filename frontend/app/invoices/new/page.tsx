import { Suspense } from "react";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";

import { InvoiceForm } from "../invoice-form";
import { SkeletonForm } from "@/components/skeleton";

export default function NewInvoicePage() {
  return (
    <>
      <AppNav current="invoices" />
      <PageShell>
        <PageHeader
          title="Nouvelle facture"
          description="Elle reste en brouillon tant que vous ne l'envoyez pas."
        />
        {/* Le formulaire utilise la date du jour : il doit être rendu à chaque visite */}
        <Suspense fallback={<SkeletonForm />}>
          <InvoiceForm />
        </Suspense>
      </PageShell>
    </>
  );
}
