import { Suspense } from "react";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";

import { GitHubCallback } from "./github-callback";

/** GitHub renvoie ici après « Autoriser », avec ?code=...&state=... */
export default function GitHubCallbackPage() {
  return (
    <>
      <AppNav current="settings" />
      <PageShell>
        <PageHeader title="Connexion à GitHub" />
        <Suspense fallback={<p className="text-pencil">Connexion en cours…</p>}>
          <GitHubCallback />
        </Suspense>
      </PageShell>
    </>
  );
}
