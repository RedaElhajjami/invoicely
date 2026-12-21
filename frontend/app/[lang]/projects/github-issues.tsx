"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { SkeletonLines } from "@/components/skeleton";
import { apiFetch } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";
import type { GitHubIssue, GitHubRepo, GitHubStatus } from "@/lib/types";

type Props = {
  /** Liens déjà présents sur le tableau (pour ne pas importer deux fois la même issue) */
  linked: Set<string>;
  onImport: (issue: GitHubIssue) => Promise<void>;
};

/** Panneau « Issues GitHub » : choisir un dépôt et ajouter ses issues ouvertes au tableau. */
export function GitHubIssues({ linked, onImport }: Props) {
  const t = useT();
  const [status, setStatus] = useState<GitHubStatus | null>(null);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [repo, setRepo] = useState("");
  const [issues, setIssues] = useState<GitHubIssue[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyUrl, setBusyUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<GitHubStatus>("/github/status")
      .then((s) => {
        setStatus(s);
        if (s.connected) return apiFetch<GitHubRepo[]>("/github/repos").then(setRepos);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  async function loadIssues(name: string) {
    setRepo(name);
    setIssues(null);
    if (!name) return;
    setLoading(true);
    setError(null);
    try {
      setIssues(await apiFetch<GitHubIssue[]>(`/github/issues?repo=${encodeURIComponent(name)}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  async function add(issue: GitHubIssue) {
    setBusyUrl(issue.html_url);
    setError(null);
    try {
      await onImport(issue);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyUrl(null);
    }
  }

  return (
    <section aria-labelledby="gh-issues" className="sheet space-y-4 p-5">
      <h2 id="gh-issues" className="font-bold">
        {t.github.issuesTitle}
      </h2>

      {status === null && !error && <SkeletonLines label={t.github.loading} count={2} />}

      {status && !status.connected && (
        <p className="text-sm text-pencil">
          {status.configured ? (
            <>
              {t.github.connectInSettings}{" "}
              <Link href="/settings" className="font-semibold text-ink hover:underline">
                {t.nav.settings}
              </Link>{" "}
              {t.github.connectInSettingsEnd}
            </>
          ) : (
            t.github.notConfigured
          )}
        </p>
      )}

      {status?.connected && (
        <label className="field">
          {t.github.repo}
          <select value={repo} onChange={(e) => void loadIssues(e.target.value)} className="input">
            <option value="">{t.github.chooseRepo}</option>
            {repos.map((r) => (
              <option key={r.full_name} value={r.full_name}>
                {r.full_name}
              </option>
            ))}
          </select>
        </label>
      )}

      {loading && <SkeletonLines label={t.github.loadingIssues} count={3} />}

      {issues && issues.length === 0 && (
        <p className="text-sm text-pencil">{t.github.noIssues}</p>
      )}

      {issues && issues.length > 0 && (
        <ul className="divide-y divide-rule">
          {issues.map((issue) => {
            const done = linked.has(issue.html_url);
            return (
              <li key={issue.html_url} className="flex items-start justify-between gap-3 py-2.5">
                <a
                  href={issue.html_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 text-sm hover:text-ink"
                >
                  <span className="text-pencil">#{issue.number}</span> {issue.title}
                </a>
                <button
                  type="button"
                  disabled={done || busyUrl === issue.html_url}
                  onClick={() => void add(issue)}
                  className="btn btn-secondary btn-sm shrink-0"
                >
                  {done ? t.github.added : t.common.add}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
    </section>
  );
}
