import type { Metadata } from "next";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDictionary, toLocale } from "@/lib/i18n";

import { Toolbox } from "./toolbox";

export async function generateMetadata({ params }: PageProps<"/[lang]/tools">): Promise<Metadata> {
  return { title: getDictionary(toLocale((await params).lang)).tools.title };
}

export default async function ToolsPage({ params }: PageProps<"/[lang]/tools">) {
  const t = getDictionary(toLocale((await params).lang));
  return (
    <>
      <AppNav current="tools" />
      <PageShell>
        <PageHeader title={t.tools.title} description={t.tools.description} />
        <Toolbox />
      </PageShell>
    </>
  );
}
