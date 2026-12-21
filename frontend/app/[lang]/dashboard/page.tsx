import Link from "next/link";

import { AppNav } from "@/components/app-nav";
import { PlusIcon } from "@/components/icons";
import { PageShell } from "@/components/page-header";
import { getDictionary, toLocale } from "@/lib/i18n";

import { ApiTest } from "./api-test";
import { DashboardStatsView } from "./dashboard-stats";
import { ModeRedirect } from "./mode-redirect";
import { TodayLabel } from "./today-label";

export async function generateMetadata({ params }: PageProps<"/[lang]/dashboard">) {
  return { title: getDictionary(toLocale((await params).lang)).dashboard.title };
}

export default async function DashboardPage({ params }: PageProps<"/[lang]/dashboard">) {
  const t = getDictionary(toLocale((await params).lang));
  return (
    <>
      <AppNav current="dashboard" />
      <ModeRedirect />
      <PageShell>
        <div className="mb-8 flex items-center justify-between gap-4">
          <TodayLabel />
          <Link href="/invoices/new" className="btn btn-primary">
            <PlusIcon size={16} />
            {t.dashboard.newInvoice}
          </Link>
        </div>

        <DashboardStatsView />

        <details className="mt-12 text-sm text-pencil">
          <summary className="cursor-pointer font-semibold hover:text-graphite">
            {t.dashboard.apiCheck}
          </summary>
          <div className="mt-3">
            <ApiTest />
          </div>
        </details>
      </PageShell>
    </>
  );
}
