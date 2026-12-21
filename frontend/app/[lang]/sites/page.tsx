import type { Metadata } from "next";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDictionary, toLocale } from "@/lib/i18n";

import { SitesManager } from "./sites-manager";

export async function generateMetadata({ params }: PageProps<"/[lang]/sites">): Promise<Metadata> {
  return { title: getDictionary(toLocale((await params).lang)).sites.title };
}

export default async function SitesPage({ params }: PageProps<"/[lang]/sites">) {
  const t = getDictionary(toLocale((await params).lang));
  return (
    <>
      <AppNav current="sites" />
      <PageShell>
        <PageHeader
          title={t.sites.title}
          description={t.sites.description}
        />
        <SitesManager />
      </PageShell>
    </>
  );
}
