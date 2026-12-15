import { Suspense } from "react";

import { AppNav } from "@/components/app-nav";
import { PageShell } from "@/components/page-header";

import { EditInvoice } from "./edit-invoice";

export default function EditInvoicePage() {
  return (
    <>
      <AppNav current="invoices" />
      <PageShell>
        <Suspense fallback={<p className="text-pencil">Chargement…</p>}>
          <EditInvoice />
        </Suspense>
      </PageShell>
    </>
  );
}
