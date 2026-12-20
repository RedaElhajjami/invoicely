import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";

import { GitHubConnection } from "./github-connection";
import { ProfileForm } from "./profile-form";

export default function SettingsPage() {
  return (
    <>
      <AppNav current="settings" />
      <PageShell>
        <PageHeader
          title="Réglages"
          description="Vos informations sur les factures, votre taux horaire et la connexion à GitHub."
        />
        <div className="grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
          <ProfileForm />
          <GitHubConnection />
        </div>
      </PageShell>
    </>
  );
}
