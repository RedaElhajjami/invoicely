"use client";

import { useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";
import type { GitHubStatus } from "@/lib/types";
import { SkeletonLines } from "@/components/skeleton";

/** Carte « GitHub » : connecter ou déconnecter son compte GitHub (OAuth). */
export function GitHubConnection() {
  const [status, setStatus] = useState<GitHubStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiFetch<GitHubStatus>("/github/status")
      .then(setStatus)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  async function connect() {
    setBusy(true);
    setError(null);
    try {
      const { url } = await apiFetch<{ url: string }>("/github/authorize");
      window.location.assign(url); // page GitHub « Autoriser Invoicely »
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    setError(null);
    try {
      await apiFetch<void>("/github/connection", { method: "DELETE" });
      setStatus((s) => (s ? { ...s, connected: false, login: null } : s));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="github-title" className="sheet space-y-4 p-6">
      <div className="flex items-center gap-3">
        <GitHubMark />
        <h2 id="github-title" className="text-lg font-bold">
          GitHub
        </h2>
      </div>
      <p className="text-sm text-pencil">
        Invoicely lit vos commits et vos pull requests pour proposer des lignes de facture avec le
        temps passé. Rien n&apos;est jamais modifié sur GitHub.
      </p>

      {status === null && !error && <SkeletonLines label="Chargement de GitHub" count={2} />}

      {status && !status.configured && (
        <p className="text-sm text-pencil">
          La connexion GitHub n&apos;est pas encore configurée sur le serveur.
        </p>
      )}

      {status?.configured && status.connected && (
        <div className="space-y-3">
          <p className="text-sm">
            Connecté en tant que{" "}
            <a
              href={`https://github.com/${status.login}`}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-ink underline-offset-2 hover:underline"
            >
              @{status.login}
            </a>
          </p>
          <button type="button" onClick={disconnect} disabled={busy} className="btn btn-secondary btn-sm">
            Déconnecter GitHub
          </button>
        </div>
      )}

      {status?.configured && !status.connected && (
        <button type="button" onClick={connect} disabled={busy} className="btn btn-primary">
          {busy ? "Redirection…" : "Se connecter avec GitHub"}
        </button>
      )}

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
    </section>
  );
}

export function GitHubMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}
