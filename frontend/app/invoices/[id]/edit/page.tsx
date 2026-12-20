import { Suspense } from "react";

import { AppNav } from "@/components/app-nav";
import { PageShell } from "@/components/page-header";

import { EditInvoice } from "./edit-invoice";
import { SkeletonForm } from "@/components/skeleton";

export default function EditInvoicePage() {
  return (
    <>
      <AppNav current="invoices" />
      <PageShell>
        <Suspense fallback={<SkeletonForm label="Chargement de la facture" />}>
          <EditInvoice />
        </Suspense>
      </PageShell>
    </>
  );
}
