import { Suspense } from "react";

import { AppNav } from "@/components/app-nav";
import { PageShell } from "@/components/page-header";

import { InvoiceDetail } from "./invoice-detail";

export default function InvoicePage() {
  return (
    <>
      <AppNav current="invoices" />
      <PageShell>
        <Suspense fallback={<p className="text-pencil">Chargement…</p>}>
          <InvoiceDetail />
        </Suspense>
      </PageShell>
    </>
  );
}
