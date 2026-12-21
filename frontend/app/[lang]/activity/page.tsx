import type { Metadata } from "next";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDictionary, toLocale } from "@/lib/i18n";

import { ActivityView } from "./activity-view";

export async function generateMetadata({ params }: PageProps<"/[lang]/activity">): Promise<Metadata> {
  return { title: getDictionary(toLocale((await params).lang)).activity.title };
}

export default async function ActivityPage({ params }: PageProps<"/[lang]/activity">) {
  const t = getDictionary(toLocale((await params).lang));
  return (
    <>
      <AppNav current="activity" />
      <PageShell>
        <PageHeader title={t.activity.title} description={t.activity.description} />
        <ActivityView />
      </PageShell>
    </>
  );
}
