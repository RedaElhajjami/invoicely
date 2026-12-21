import Link from "next/link";

import { AppNav } from "@/components/app-nav";
import { PlusIcon } from "@/components/icons";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDictionary, toLocale } from "@/lib/i18n";

import { InvoicesList } from "./invoices-list";

export default async function InvoicesPage({ params }: PageProps<"/[lang]/invoices">) {
  const t = getDictionary(toLocale((await params).lang));
  return (
    <>
      <AppNav current="invoices" />
      <PageShell>
        <PageHeader
          title={t.invoices.title}
          description={t.invoices.description}
          actions={
            <Link href="/invoices/new" className="btn btn-primary">
              <PlusIcon size={16} />
              {t.invoices.newInvoice}
            </Link>
          }
        />
        <InvoicesList />
      </PageShell>
    </>
  );
}
