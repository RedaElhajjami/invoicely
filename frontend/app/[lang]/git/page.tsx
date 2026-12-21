import type { Metadata } from "next";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDictionary, toLocale } from "@/lib/i18n";

import { GitCycle } from "./git-cycle";
import { GitGuide } from "./git-guide";

export async function generateMetadata({ params }: PageProps<"/[lang]/git">): Promise<Metadata> {
  return { title: getDictionary(toLocale((await params).lang)).git.title };
}

export default async function GitGuidePage({ params }: PageProps<"/[lang]/git">) {
  const t = getDictionary(toLocale((await params).lang));
  return (
    <>
      <AppNav current="git" />
      <PageShell>
        <PageHeader title={t.git.title} description={t.git.description} />
        <div className="space-y-10">
          <GitCycle t={t.git} />
          <GitGuide />
        </div>
      </PageShell>
    </>
  );
}
