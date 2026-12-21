import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDictionary, toLocale } from "@/lib/i18n";

import { ClientsManager } from "./clients-manager";

export default async function ClientsPage({ params }: PageProps<"/[lang]/clients">) {
  const t = getDictionary(toLocale((await params).lang));
  return (
    <>
      <AppNav current="clients" />
      <PageShell>
        <PageHeader title={t.clients.title} description={t.clients.description} />
        <ClientsManager />
      </PageShell>
    </>
  );
}
