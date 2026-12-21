"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { apiFetch } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";
import type { GitHubStatus } from "@/lib/types";

export function GitHubCallback() {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const code = params.get("code");
  const state = params.get("state");
  // Pas de code : l'utilisateur a cliqué « Cancel » sur GitHub, ou le lien est incomplet
  const missing = !code || !state ? (params.get("error_description") ?? t.github.cancelled) : null;
  const [apiError, setApiError] = useState<string | null>(null);
  const error = missing ?? apiError;
  // Le code GitHub ne sert qu'une fois : on évite un 2e appel (React l'exécute 2 fois en dev)
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current || !code || !state) return;
    sent.current = true;

    apiFetch<GitHubStatus>("/github/callback", {
      method: "POST",
      body: JSON.stringify({ code, state }),
    })
      .then(() => router.replace("/settings"))
      .catch((e: unknown) => setApiError(e instanceof Error ? e.message : String(e)));
  }, [code, state, router]);

  if (!error) {
    return <p className="text-pencil">{t.github.connecting}</p>;
  }
  return (
    <div className="sheet max-w-lg space-y-4 p-6">
      <p role="alert" className="error-text">
        {error}
      </p>
      <Link href="/settings" className="btn btn-secondary btn-sm">
        {t.github.backToSettings}
      </Link>
    </div>
  );
}
