"use client";

import { useEffect, useState } from "react";

import { GitHubMark } from "@/components/github-mark";
import { apiFetch } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";
import type { GitHubStatus } from "@/lib/types";
import { SkeletonLines } from "@/components/skeleton";

/** Carte « GitHub » : connecter ou déconnecter son compte GitHub (OAuth). */
export function GitHubConnection() {
  const t = useT();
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
          {t.github.title}
        </h2>
      </div>
      <p className="text-sm text-pencil">{t.github.intro}</p>

      {status === null && !error && <SkeletonLines label={t.github.loading} count={2} />}

      {status && !status.configured && (
        <p className="text-sm text-pencil">{t.github.notConfigured}</p>
      )}

      {status?.configured && status.connected && (
        <div className="space-y-3">
          <p className="text-sm">
            {t.github.connectedAs}{" "}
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
            {t.github.disconnect}
          </button>
        </div>
      )}

      {status?.configured && !status.connected && (
        <button type="button" onClick={connect} disabled={busy} className="btn btn-primary">
          {busy ? t.github.redirecting : t.github.connect}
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
