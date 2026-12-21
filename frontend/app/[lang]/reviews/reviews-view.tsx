"use client";

import { useCallback, useEffect, useState } from "react";

import { GitHubNotice } from "@/app/[lang]/activity/github-notice";
import { rememberReviewCount } from "@/components/app-nav";
import { RefreshIcon } from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { apiFetch } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";
import type { ReviewPull, ReviewsReport } from "@/lib/types";

const HOUR_MS = 60 * 60 * 1000;

export function ReviewsView() {
  const t = useT();
  const [report, setReport] = useState<ReviewsReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await apiFetch<ReviewsReport>("/activity/reviews");
      setReport(next);
      rememberReviewCount(next.to_review.length);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- premier chargement
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="btn btn-quiet btn-sm"
        >
          <RefreshIcon size={14} />
          {t.reviews.refresh}
        </button>
      </div>

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}

      {report && <GitHubNotice github={report.github} />}

      {!report && loading ? (
        <div role="status" aria-label={t.reviews.loading} className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="sheet space-y-4 p-5">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ))}
        </div>
      ) : (
        report?.github.connected && (
          <div className={`grid items-start gap-6 lg:grid-cols-2 ${loading ? "opacity-50" : ""}`}>
            <Queue
              id="to-review"
              title={t.reviews.toReviewTitle}
              empty={t.reviews.toReviewEmpty}
              pulls={report.to_review}
              showAuthor
            />
            <Queue id="mine" title={t.reviews.mineTitle} empty={t.reviews.mineEmpty} pulls={report.mine} />
          </div>
        )
      )}
    </div>
  );
}

function Queue({
  id,
  title,
  empty,
  pulls,
  showAuthor = false,
}: {
  id: string;
  title: string;
  empty: string;
  pulls: ReviewPull[];
  showAuthor?: boolean;
}) {
  return (
    <section aria-labelledby={id} className="sheet overflow-hidden">
      <h2 id={id} className="flex items-center justify-between border-b border-rule px-5 py-4 text-lg font-bold">
        {title}
        <span
          className={`figures rounded-full px-2.5 text-sm font-semibold ${
            pulls.length > 0 ? "bg-night text-white" : "bg-paper text-pencil"
          }`}
        >
          {pulls.length}
        </span>
      </h2>
      {pulls.length === 0 ? (
        <p className="px-5 py-10 text-center text-pencil">{empty}</p>
      ) : (
        <ol>
          {pulls.map((pull) => (
            <PullRow key={pull.url} pull={pull} showAuthor={showAuthor} />
          ))}
        </ol>
      )}
    </section>
  );
}

/** Une PR : depuis combien de temps elle attend (en grand), puis son titre et son état. */
function PullRow({ pull, showAuthor }: { pull: ReviewPull; showAuthor: boolean }) {
  const t = useT();
  const [now] = useState(() => Date.now());
  const hours = Math.max(0, Math.floor((now - new Date(pull.created_at).getTime()) / HOUR_MS));
  const age = hours < 24 ? t.reviews.hours(hours) : t.reviews.days(Math.floor(hours / 24));
  const badges: [string, string][] = [];
  if (pull.draft) badges.push([t.reviews.draft, "bg-paper text-pencil"]);
  if (pull.review === "approved") badges.push([t.reviews.approved, "bg-paid-wash text-paid"]);
  if (pull.review === "changes_requested")
    badges.push([t.reviews.changes, "bg-overdue-wash text-overdue"]);

  return (
    <li className="flex gap-4 border-b border-rule px-5 py-4 last:border-b-0">
      <div className="w-14 shrink-0 text-right" title={pull.stale ? t.reviews.stale : undefined}>
        <p
          className={`display figures text-3xl leading-none font-bold ${
            pull.stale ? "text-overdue" : "text-graphite"
          }`}
        >
          {age}
        </p>
        <p className="mt-1 text-[0.6875rem] leading-tight text-pencil">{t.reviews.openedFor}</p>
      </div>
      <div className="min-w-0 flex-1">
        <a
          href={pull.url}
          target="_blank"
          rel="noreferrer"
          className="block font-semibold leading-snug break-words hover:text-ink"
        >
          {pull.title}
        </a>
        <p className="mt-1 text-sm text-pencil">
          {pull.repo} #{pull.number}
          {showAuthor && pull.author ? `, ${t.reviews.by(pull.author)}` : ""}
          {pull.comments > 0 ? `, ${t.reviews.comments(pull.comments)}` : ""}
        </p>
        {(badges.length > 0 || pull.stale) && (
          <p className="mt-2 flex flex-wrap gap-1.5">
            {badges.map(([label, tone]) => (
              <span key={label} className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}>
                {label}
              </span>
            ))}
            {pull.stale && (
              <span className="rounded-full bg-overdue-wash px-2 py-0.5 text-xs font-semibold text-overdue">
                {t.reviews.stale}
              </span>
            )}
          </p>
        )}
      </div>
    </li>
  );
}
