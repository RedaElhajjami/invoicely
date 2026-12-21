import { Suspense } from "react";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDictionary, toLocale } from "@/lib/i18n";

import { GitHubCallback } from "./github-callback";

/** GitHub renvoie ici après « Autoriser », avec ?code=...&state=... */
export default async function GitHubCallbackPage({
  params,
}: PageProps<"/[lang]/settings/github/callback">) {
  const t = getDictionary(toLocale((await params).lang));
  return (
    <>
      <AppNav current="settings" />
      <PageShell>
        <PageHeader title={t.github.callbackTitle} />
        <Suspense fallback={<p className="text-pencil">{t.github.connecting}</p>}>
          <GitHubCallback />
        </Suspense>
      </PageShell>
    </>
  );
}
