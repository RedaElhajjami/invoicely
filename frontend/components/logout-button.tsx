"use client";

import { useRouter } from "next/navigation";

import { LogoutIcon } from "@/components/icons";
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
    <button
      onClick={logout}
      title={t.nav.logout}
      className="inline-flex items-center gap-2 text-sm font-semibold whitespace-nowrap text-night-text transition-colors hover:text-white"
    >
      <LogoutIcon size={16} />
      <span className="nav-label">{t.nav.logout}</span>
    </button>
  );
}
