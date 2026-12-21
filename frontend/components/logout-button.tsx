"use client";

import { useRouter } from "next/navigation";

import { useT } from "@/lib/i18n/provider";
import { createClient } from "@/lib/supabase/client";

export function LogoutButton() {
  const router = useRouter();
  const t = useT();

  async function logout() {
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <button onClick={logout} className="btn btn-quiet btn-sm">
      {t.nav.logout}
    </button>
  );
}
