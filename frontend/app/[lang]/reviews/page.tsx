import type { Metadata } from "next";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDictionary, toLocale } from "@/lib/i18n";

import { ReviewsView } from "./reviews-view";

export async function generateMetadata({ params }: PageProps<"/[lang]/reviews">): Promise<Metadata> {
  return { title: getDictionary(toLocale((await params).lang)).reviews.title };
}

export default async function ReviewsPage({ params }: PageProps<"/[lang]/reviews">) {
  const t = getDictionary(toLocale((await params).lang));
  return (
    <>
      <AppNav current="reviews" />
      <PageShell>
        <PageHeader title={t.reviews.title} description={t.reviews.description} />
        <ReviewsView />
      </PageShell>
    </>
  );
}
