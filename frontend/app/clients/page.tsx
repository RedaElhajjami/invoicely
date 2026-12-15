import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";

import { ClientsManager } from "./clients-manager";

export default function ClientsPage() {
  return (
    <>
      <AppNav current="clients" />
      <PageShell>
        <PageHeader title="Clients" description="Les personnes et entreprises à qui vous facturez." />
        <ClientsManager />
      </PageShell>
    </>
  );
}
