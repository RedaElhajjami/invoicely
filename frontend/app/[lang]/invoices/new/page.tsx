import { Suspense } from "react";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDictionary, toLocale } from "@/lib/i18n";

import { InvoiceForm } from "../invoice-form";
import { SkeletonForm } from "@/components/skeleton";

export default async function NewInvoicePage({ params }: PageProps<"/[lang]/invoices/new">) {
  const t = getDictionary(toLocale((await params).lang));
  return (
    <>
      <AppNav current="invoices" />
      <PageShell>
        <PageHeader
          title={t.invoiceForm.newTitle}
          description={t.invoiceForm.newDescription}
        />
        {/* Le formulaire utilise la date du jour : il doit être rendu à chaque visite */}
        <Suspense fallback={<SkeletonForm />}>
          <InvoiceForm />
        </Suspense>
      </PageShell>
    </>
  );
}
