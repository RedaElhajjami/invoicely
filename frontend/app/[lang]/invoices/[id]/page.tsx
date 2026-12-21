import { Suspense } from "react";

import { AppNav } from "@/components/app-nav";
import { PageShell } from "@/components/page-header";

import { InvoiceDetail } from "./invoice-detail";
import { SkeletonDocument } from "@/components/skeleton";

export default function InvoicePage() {
  return (
    <>
      <AppNav current="invoices" />
      <PageShell>
        <Suspense fallback={<SkeletonDocument />}>
          <InvoiceDetail />
        </Suspense>
      </PageShell>
    </>
  );
}
