import type { Metadata } from "next";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDictionary, toLocale } from "@/lib/i18n";

import { DeploysView } from "./deploys-view";

export async function generateMetadata({ params }: PageProps<"/[lang]/deploys">): Promise<Metadata> {
  return { title: getDictionary(toLocale((await params).lang)).deploys.title };
}

export default async function DeploysPage({ params }: PageProps<"/[lang]/deploys">) {
  const t = getDictionary(toLocale((await params).lang));
  return (
    <>
      <AppNav current="deploys" />
      <PageShell>
        <PageHeader title={t.deploys.title} description={t.deploys.description} />
        <DeploysView />
      </PageShell>
    </>
  );
}
