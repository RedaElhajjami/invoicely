import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDictionary, toLocale } from "@/lib/i18n";

import { GitHubConnection } from "./github-connection";
import { ProfileForm } from "./profile-form";

export default async function SettingsPage({ params }: PageProps<"/[lang]/settings">) {
  const t = getDictionary(toLocale((await params).lang));
  return (
    <>
      <AppNav current="settings" />
      <PageShell>
        <PageHeader
          title={t.settings.title}
          description={t.settings.description}
        />
        <div className="grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
          <ProfileForm />
          <GitHubConnection />
        </div>
      </PageShell>
    </>
  );
}
