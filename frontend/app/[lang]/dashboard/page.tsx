import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDictionary, toLocale } from "@/lib/i18n";
import type { Dictionary } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

import { ApiTest } from "./api-test";
import { DashboardStatsView } from "./dashboard-stats";

export default async function DashboardPage({ params }: PageProps<"/[lang]/dashboard">) {
  const t = getDictionary(toLocale((await params).lang));
  return (
    <>
      <AppNav current="dashboard" />
      <PageShell>
        {/* La lecture de la session dépend de la requête : elle doit être dans un Suspense */}
        <Suspense fallback={<PageHeader title={t.dashboard.title} />}>
          <Greeting t={t} />
        </Suspense>

        <div className="mb-12">
          <DashboardStatsView />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/invoices/new"
            className="group sheet flex flex-col gap-1 p-6 transition-colors hover:border-ink"
          >
            <span className="text-lg font-bold group-hover:text-ink">{t.dashboard.quick.invoice.title}</span>
            <span className="text-pencil">{t.dashboard.quick.invoice.text}</span>
          </Link>
          <Link
            href="/clients"
            className="group sheet flex flex-col gap-1 p-6 transition-colors hover:border-ink"
          >
            <span className="text-lg font-bold group-hover:text-ink">{t.dashboard.quick.client.title}</span>
            <span className="text-pencil">{t.dashboard.quick.client.text}</span>
          </Link>
        </div>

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

async function Greeting({ t }: { t: Dictionary }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims) {
    redirect("/login");
  }

  return (
    <PageHeader
      title={t.dashboard.title}
      description={
        <>
          {t.dashboard.signedInAs} <span className="font-semibold text-graphite">{String(claims.email ?? "")}</span>
        </>
      }
    />
  );
}
