"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { GitHubMark } from "@/components/github-mark";
import { CheckIcon, PlusIcon } from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { apiFetch } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";
import type { GitHubIssue, GitHubRepo, GitHubStatus } from "@/lib/types";

type Props = {
  /** Liens déjà présents sur le tableau (pour ne pas importer deux fois la même issue) */
  linked: Set<string>;
  onImport: (issue: GitHubIssue) => Promise<void>;
};

const REPO_KEY = "invoicely:projects:repo";

/**
 * Bandeau « Issues GitHub », au-dessus du tableau : choisir un dépôt, puis ajouter
 * ses issues ouvertes comme tâches « À faire ». Les issues défilent sur une ligne.
 */
export function GitHubIssues({ linked, onImport }: Props) {
  const t = useT();
  const [status, setStatus] = useState<GitHubStatus | null>(null);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [repo, setRepo] = useState("");
  const [issues, setIssues] = useState<GitHubIssue[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyUrl, setBusyUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadIssues(name: string) {
    setRepo(name);
    setIssues(null);
    if (!name) return;
    window.localStorage.setItem(REPO_KEY, name);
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

  useEffect(() => {
    apiFetch<GitHubStatus>("/github/status")
      .then(async (s) => {
        setStatus(s);
        if (!s.connected) return;
        const list = await apiFetch<GitHubRepo[]>("/github/repos");
        setRepos(list);
        // Rouvre le dernier dépôt choisi
        const saved = window.localStorage.getItem(REPO_KEY);
        if (saved && list.some((r) => r.full_name === saved)) await loadIssues(saved);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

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
    <section aria-labelledby="gh-issues" className="sheet overflow-hidden">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-rule bg-night px-5 py-3.5 text-night-text">
        <h2 id="gh-issues" className="flex items-center gap-2 font-bold text-white">
          <GitHubMark size={18} />
          {t.github.issuesTitle}
        </h2>
        <p className="hidden text-sm md:block">{t.projects.issuesHint}</p>
        {status?.connected && (
          <label className="ml-auto flex items-center gap-2 text-sm font-semibold">
            {t.github.repo}
            <select
              value={repo}
              onChange={(e) => void loadIssues(e.target.value)}
              className="input min-h-9 w-56 border-white/20 bg-white/10 py-1 text-sm text-white [&>option]:text-graphite"
            >
              <option value="">{t.github.chooseRepo}</option>
              {repos.map((r) => (
                <option key={r.full_name} value={r.full_name}>
                  {r.full_name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="px-5 py-4">
        {status === null && !error && <Skeleton className="h-10 w-full" />}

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

        {status?.connected && !repo && <p className="text-sm text-pencil">{t.projects.pickRepo}</p>}

        {loading && (
          <div role="status" className="flex gap-3">
            <span className="sr-only">{t.github.loadingIssues}</span>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-16 w-60 shrink-0" />
            ))}
          </div>
        )}

        {issues && issues.length === 0 && <p className="text-sm text-pencil">{t.github.noIssues}</p>}

        {issues && issues.length > 0 && (
          <ul className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-1">
            {issues.map((issue) => {
              const done = linked.has(issue.html_url);
              return (
                <li
                  key={issue.html_url}
                  className={`flex w-64 shrink-0 snap-start items-start gap-3 rounded-xl border p-3 ${
                    done ? "border-paid/30 bg-paid-wash/50" : "border-rule bg-paper/60"
                  }`}
                >
                  <a
                    href={issue.html_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="line-clamp-2 min-w-0 flex-1 text-sm hover:text-ink"
                  >
                    <span className="font-semibold text-pencil">#{issue.number}</span> {issue.title}
                  </a>
                  <button
                    type="button"
                    disabled={done || busyUrl === issue.html_url}
                    onClick={() => void add(issue)}
                    aria-label={done ? t.github.added : `${t.common.add} #${issue.number}`}
                    title={done ? t.github.added : t.common.add}
                    className={`grid size-8 shrink-0 place-items-center rounded-full transition-colors ${
                      done
                        ? "bg-paid text-white"
                        : "bg-highlighter text-night hover:bg-night hover:text-highlighter"
                    }`}
                  >
                    {done ? <CheckIcon size={15} strokeWidth={3} /> : <PlusIcon size={16} />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {error && (
          <p role="alert" className="error-text mt-2">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
