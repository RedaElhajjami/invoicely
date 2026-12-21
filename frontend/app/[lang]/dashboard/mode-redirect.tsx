"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { homePath, isFreelance, useAccountMode } from "@/lib/account-mode";

/** Étudiants et devs en équipe n'ont pas de factures : leur accueil est la page Activité. */
export function ModeRedirect() {
  const router = useRouter();
  const mode = useAccountMode();
  useEffect(() => {
    if (!isFreelance(mode)) router.replace(homePath(mode));
  }, [mode, router]);
  return null;
}
