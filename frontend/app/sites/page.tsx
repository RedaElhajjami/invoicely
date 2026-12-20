import type { Metadata } from "next";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";

import { SitesManager } from "./sites-manager";

export const metadata: Metadata = { title: "Sites" };

export default function SitesPage() {
  return (
    <>
      <AppNav current="sites" />
      <PageShell>
        <PageHeader
          title="Sites"
          description="Les sites que vous avez livrés. Invoicely les vérifie toutes les 5 minutes et vous écrit dès que l'un d'eux tombe, puis quand il revient."
        />
        <SitesManager />
      </PageShell>
    </>
  );
}
