import { AppNav } from "@/components/app-nav";
import { LanguageSwitcher } from "@/components/language-switcher";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDictionary, toLocale } from "@/lib/i18n";

import { AccountModeSettings } from "./account-mode-settings";
import { DeployConnections } from "./deploy-connections";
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
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[1fr_22rem]">
          <div className="space-y-8">
            <AccountModeSettings />
            <ProfileForm />
          </div>
          <div className="space-y-8">
            <GitHubConnection />
            <DeployConnections />
            <section aria-labelledby="language-title" className="sheet space-y-3 p-6">
              <h2 id="language-title" className="text-lg font-bold">
                {t.settings.languageTitle}
              </h2>
              <p className="text-sm text-pencil">{t.settings.languageHint}</p>
              <LanguageSwitcher />
            </section>
          </div>
        </div>
      </PageShell>
    </>
  );
}
