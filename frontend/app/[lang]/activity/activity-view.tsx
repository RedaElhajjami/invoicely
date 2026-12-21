"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { EmptyState } from "@/components/empty-state";
import {
  ActivityIcon,
  CheckIcon,
  CommitIcon,
  CopyIcon,
  PullRequestIcon,
  RefreshIcon,
} from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { PERIODS, periodRange, summaryText, type Period } from "@/lib/activity";
import { apiFetch } from "@/lib/api";
import { useFormat, useT } from "@/lib/i18n/provider";
import type { ActivityPull, ActivityReport, RepoActivity } from "@/lib/types";

import { GitHubNotice } from "./github-notice";

const PERIOD_KEY = "invoicely:activity:period";
const COMMITS_SHOWN = 3; // par projet, avant « Voir les autres »

export function ActivityView() {
  const t = useT();
  const [period, setPeriod] = useState<Period>("today");
  const [report, setReport] = useState<ActivityReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Dernière période choisie (gardée dans le navigateur)
  useEffect(() => {
    const saved = localStorage.getItem(PERIOD_KEY) as Period | null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture du choix gardé
    if (saved && PERIODS.includes(saved)) setPeriod(saved);
  }, []);

  const load = useCallback(async (p: Period) => {
    setLoading(true);
    setError(null);
    const { since, until } = periodRange(p);
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    try {
      setReport(
        await apiFetch<ActivityReport>(
          `/activity?since=${since}&until=${until}&tz=${encodeURIComponent(tz)}`,
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement de la période
    void load(period);
  }, [period, load]);

  function choose(p: Period) {
    localStorage.setItem(PERIOD_KEY, p);
    setPeriod(p);
  }

  async function copy() {
    if (!report) return;
    await navigator.clipboard.writeText(summaryText(report, t.activity.periods[period], t));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="radiogroup"
          aria-label={t.activity.periodLabel}
          className="inline-flex rounded-lg border border-rule bg-sheet p-1"
        >
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={p === period}
              onClick={() => choose(p)}
              className={`rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                p === period ? "bg-night text-white" : "text-pencil hover:text-graphite"
              }`}
            >
              {t.activity.periods[p]}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span aria-live="polite" className="text-sm text-paid">
            {copied ? t.activity.copied : ""}
          </span>
          <button
            type="button"
            onClick={() => void load(period)}
            disabled={loading}
            className="btn btn-quiet btn-sm"
          >
            <RefreshIcon size={14} />
            {t.activity.refresh}
          </button>
          <button
            type="button"
            onClick={() => void copy()}
            disabled={!report || loading}
            className="btn btn-secondary btn-sm"
          >
            <CopyIcon size={14} />
            {t.activity.copy}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}

      {loading && !report ? (
        <ActivitySkeleton label={t.activity.loading} />
      ) : (
        report && (
          <div className={`space-y-8 transition-opacity ${loading ? "opacity-50" : ""}`} aria-busy={loading}>
            <Report report={report} period={period} />
          </div>
        )
      )}
    </div>
  );
}

function Report({ report, period }: { report: ActivityReport; period: Period }) {
  const t = useT();
  const merged = report.repos.reduce((n, r) => n + r.pulls_merged.length, 0);
  const codeRepos = report.repos.filter((r) => r.commits_count > 0).length;
  const empty = report.repos.length === 0 && report.tasks_done.length === 0;

  return (
    <>
      <GitHubNotice github={report.github} />

      <section aria-label={t.activity.title} className="space-y-5">
        <div>
          <p className="display text-4xl leading-[1.05] font-bold text-balance sm:text-5xl">
            {report.commits_count > 0
              ? t.activity.headline(t.activity.duration(report.total_minutes), codeRepos)
              : t.activity.headlineNoCode}
          </p>
          <p className="mt-2 text-lg text-pencil">
            {t.activity.subline(report.commits_count, merged, report.tasks_done.length)}
          </p>
        </div>
        {(period === "week" || period === "month") && <DayStrip report={report} />}
      </section>

      {empty && report.github.connected ? (
        <EmptyState Icon={ActivityIcon} title={t.activity.emptyTitle}>
          {t.activity.emptyText}
        </EmptyState>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[1fr_20rem]">
          <div className="space-y-6">
            {report.repos.map((repo) => (
              <RepoCard key={repo.repo} repo={repo} />
            ))}
            {report.commits_count > 0 && (
              <p className="text-sm text-pencil">{t.activity.timeHint}</p>
            )}
          </div>
          {report.tasks_done.length > 0 && <TasksDone report={report} />}
        </div>
      )}
    </>
  );
}

/** Une barre par jour : la hauteur suit le temps de code. */
function DayStrip({ report }: { report: ActivityReport }) {
  const t = useT();
  const f = useFormat();
  const max = Math.max(60, ...report.days.map((d) => d.minutes));
  const dense = report.days.length > 10;

  return (
    <figure className="sheet px-5 pt-5 pb-3">
      <figcaption className="mb-3 text-sm font-semibold text-pencil">{t.activity.dayStrip}</figcaption>
      <ol className="flex h-24 items-end gap-1 sm:gap-1.5">
        {report.days.map((d) => {
          const label = t.activity.dayBar(
            f.date(d.day, "long"),
            t.activity.duration(d.minutes),
            d.commits,
          );
          return (
            <li key={d.day} title={label} className="flex h-full flex-1 flex-col justify-end">
              <span className="sr-only">{label}</span>
              <span
                aria-hidden="true"
                className={`block w-full rounded-t-[3px] ${d.minutes > 0 ? "bg-ink" : "bg-rule"}`}
                style={{ height: d.minutes > 0 ? `${Math.max(6, (d.minutes / max) * 100)}%` : "2px" }}
              />
            </li>
          );
        })}
      </ol>
      <ol aria-hidden="true" className="mt-1.5 flex gap-1 text-center text-[0.6875rem] text-pencil sm:gap-1.5">
        {report.days.map((d, i) => {
          const date = new Date(`${d.day}T00:00:00`);
          const show = !dense || i % 5 === 0 || i === report.days.length - 1;
          return (
            <li key={d.day} className="flex-1 truncate">
              {show
                ? dense
                  ? date.getDate()
                  : date.toLocaleDateString(f.locale === "fr" ? "fr-FR" : "en-GB", { weekday: "short" })
                : ""}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

function RepoCard({ repo }: { repo: RepoActivity }) {
  const t = useT();
  const f = useFormat();
  const [expanded, setExpanded] = useState(false);
  const [owner, name] = repo.repo.includes("/") ? repo.repo.split("/", 2) : ["", repo.repo];

  // Les COMMITS_SHOWN premiers commits (jours les plus récents d'abord), puis le reste replié
  const visibleDays = useMemo(() => {
    if (expanded) return repo.days;
    let left = COMMITS_SHOWN;
    return repo.days
      .map((d) => {
        const commits = d.commits.slice(0, Math.max(0, left));
        left -= commits.length;
        return { ...d, commits };
      })
      .filter((d) => d.commits.length > 0);
  }, [repo.days, expanded]);
  const hidden = repo.commits_count - visibleDays.reduce((n, d) => n + d.commits.length, 0);
  const pulls = [
    ...repo.pulls_merged,
    ...repo.pulls_opened.filter((p) => !repo.pulls_merged.some((m) => m.url === p.url)),
  ];

  return (
    <article className="sheet overflow-hidden">
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-rule px-5 py-4">
        <h2 className="display min-w-0 truncate text-2xl font-bold">
          <a
            href={`https://github.com/${repo.repo}`}
            target="_blank"
            rel="noreferrer"
            className="hover:text-ink"
          >
            {owner && <span className="font-semibold text-pencil">{owner}/</span>}
            {name}
          </a>
        </h2>
        {repo.commits_count > 0 && (
          <p className="text-sm text-pencil">
            <span className="display figures text-xl font-bold text-graphite">
              {t.activity.duration(repo.minutes)}
            </span>{" "}
            {t.activity.commits(repo.commits_count)}
          </p>
        )}
      </header>

      {pulls.length > 0 && (
        <ul className="space-y-1 border-b border-rule px-5 py-3">
          {pulls.map((pull) => (
            <PullLine key={pull.url} pull={pull} />
          ))}
        </ul>
      )}

      {visibleDays.length > 0 && (
        <div className="space-y-4 px-5 py-4">
          {visibleDays.map((day) => (
            <section key={day.day} aria-label={f.date(day.day, "full")}>
              <h3 className="mb-2 flex items-baseline justify-between gap-4 text-sm">
                <span className="font-bold first-letter:uppercase">{f.date(day.day, "full")}</span>
                <span className="figures text-pencil">{t.activity.duration(day.minutes)}</span>
              </h3>
              {/* Les commits sur un « rail », comme dans un historique git */}
              <ol className="ml-1.5 border-l-2 border-rule">
                {day.commits.map((commit) => (
                  <li key={commit.sha} className="relative py-1.5 pl-5">
                    <span
                      aria-hidden="true"
                      className="absolute top-3 -left-[5px] size-2 rounded-full border-2 border-sheet bg-ink ring-1 ring-ink"
                    />
                    <a
                      href={commit.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block text-[0.9375rem] leading-snug break-words hover:text-ink"
                    >
                      {commit.message}
                    </a>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-pencil">
                      <time dateTime={commit.authored_at}>{f.date(commit.authored_at, "time")}</time>
                      <code className="font-mono">{commit.sha.slice(0, 7)}</code>
                      {!["main", "master"].includes(commit.branch) && (
                        <span className="rounded bg-paper px-1.5 py-px font-mono text-graphite">
                          {commit.branch}
                        </span>
                      )}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          ))}
          {(hidden > 0 || expanded) && repo.commits_count > COMMITS_SHOWN && (
            <button
              type="button"
              onClick={() => setExpanded(!expanded)}
              aria-expanded={expanded}
              className="btn btn-quiet btn-sm -ml-2"
            >
              <CommitIcon size={14} />
              {expanded ? t.activity.showLess : t.activity.showMore(hidden)}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function PullLine({ pull }: { pull: ActivityPull }) {
  const t = useT();
  const [label, tone] = pull.merged_at
    ? [t.activity.merged, "bg-paid-wash text-paid"]
    : pull.draft
      ? [t.activity.draft, "bg-paper text-pencil"]
      : [t.activity.opened, "bg-ink-wash text-ink"];
  return (
    <li className="flex items-center gap-3 py-1">
      <PullRequestIcon size={16} className={pull.merged_at ? "shrink-0 text-paid" : "shrink-0 text-ink"} />
      <a
        href={pull.url}
        target="_blank"
        rel="noreferrer"
        className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold hover:text-ink"
      >
        <span className="font-normal text-pencil">#{pull.number}</span> {pull.title}
      </a>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}>{label}</span>
    </li>
  );
}

function TasksDone({ report }: { report: ActivityReport }) {
  const t = useT();
  const f = useFormat();
  return (
    <aside aria-labelledby="tasks-done" className="sheet p-5 lg:sticky lg:top-6">
      <h2 id="tasks-done" className="mb-3 flex items-center justify-between font-bold">
        {t.activity.tasksTitle}
        <span className="figures rounded-full bg-paid-wash px-2 text-xs font-semibold text-paid">
          {report.tasks_done.length}
        </span>
      </h2>
      <ul className="space-y-3">
        {report.tasks_done.map((task) => (
          <li key={task.id} className="flex gap-2.5">
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-paid text-white">
              <CheckIcon size={12} strokeWidth={3} />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold break-words">{task.title}</span>
              <span className="block text-xs text-pencil">
                {[task.board, f.date(task.completed_at, "dayTime")].filter(Boolean).join(", ")}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

function ActivitySkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-6">
      <Skeleton className="h-12 w-3/4 max-w-xl" />
      <Skeleton className="h-5 w-1/2 max-w-sm" />
      {[0, 1].map((i) => (
        <div key={i} className="sheet space-y-3 p-5">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}
