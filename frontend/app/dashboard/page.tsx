import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";

import { ApiTest } from "./api-test";
import { DashboardStatsView } from "./dashboard-stats";

export default function DashboardPage() {
  return (
    <>
      <AppNav current="dashboard" />
      <PageShell>
        {/* La lecture de la session dépend de la requête : elle doit être dans un Suspense */}
        <Suspense fallback={<PageHeader title="Tableau de bord" />}>
          <Greeting />
        </Suspense>

        <div className="mb-12">
          <DashboardStatsView />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/invoices/new"
            className="group sheet flex flex-col gap-1 p-6 transition-colors hover:border-ink"
          >
            <span className="text-lg font-bold group-hover:text-ink">Nouvelle facture</span>
            <span className="text-pencil">Un brouillon que vous pourrez relire avant l&apos;envoi.</span>
          </Link>
          <Link
            href="/clients"
            className="group sheet flex flex-col gap-1 p-6 transition-colors hover:border-ink"
          >
            <span className="text-lg font-bold group-hover:text-ink">Ajouter un client</span>
            <span className="text-pencil">Son nom et son email suffisent pour lui facturer.</span>
          </Link>
        </div>

        <details className="mt-12 text-sm text-pencil">
          <summary className="cursor-pointer font-semibold hover:text-graphite">
            Vérifier la connexion à l&apos;API
          </summary>
          <div className="mt-3">
            <ApiTest />
          </div>
        </details>
      </PageShell>
    </>
  );
}

async function Greeting() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims) {
    redirect("/login");
  }

  return (
    <PageHeader
      title="Tableau de bord"
      description={
        <>
          Connecté avec <span className="font-semibold text-graphite">{String(claims.email ?? "")}</span>
        </>
      }
    />
  );
}
