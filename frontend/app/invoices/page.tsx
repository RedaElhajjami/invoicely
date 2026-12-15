import Link from "next/link";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";

import { InvoicesList } from "./invoices-list";

export default function InvoicesPage() {
  return (
    <>
      <AppNav current="invoices" />
      <PageShell>
        <PageHeader
          title="Factures"
          actions={
            <Link href="/invoices/new" className="btn btn-primary">
              Nouvelle facture
            </Link>
          }
        />
        <InvoicesList />
      </PageShell>
    </>
  );
}
