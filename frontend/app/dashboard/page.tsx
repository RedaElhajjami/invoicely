import { Suspense } from "react";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import { ApiTest } from "./api-test";
import { LogoutButton } from "./logout-button";

export default function DashboardPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <h1 className="text-3xl font-bold">Tableau de bord</h1>
      {/* La lecture de la session dépend de la requête : elle doit être dans un Suspense */}
      <Suspense fallback={<p>Chargement…</p>}>
        <UserInfo />
      </Suspense>
      <ApiTest />
    </main>
  );
}

async function UserInfo() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims) {
    redirect("/login");
  }

  return (
    <div className="flex items-center justify-between rounded-lg border p-4">
      <p>
        Connecté en tant que <strong>{String(claims.email ?? "")}</strong>
      </p>
      <LogoutButton />
    </div>
  );
}
