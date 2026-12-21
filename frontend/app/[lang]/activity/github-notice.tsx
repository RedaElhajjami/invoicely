"use client";

import Link from "next/link";

import { GitHubMark } from "@/components/github-mark";
import { useT } from "@/lib/i18n/provider";
import type { GitHubState } from "@/lib/types";

/** GitHub pas connecté, pas configuré, ou en panne : ce qui manque et comment y remédier. */
export function GitHubNotice({ github }: { github: GitHubState }) {
  const t = useT();
  if (github.connected && !github.error) return null;

  if (github.connected && github.error) {
    return (
      <p role="status" className="rounded-lg bg-overdue-wash px-4 py-3 text-sm text-overdue">
        {t.activity.githubError(github.error)}
      </p>
    );
  }

  return (
    <div className="sheet flex flex-wrap items-center gap-x-6 gap-y-4 border-dashed px-5 py-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-night text-white">
        <GitHubMark size={22} />
      </span>
      <div className="min-w-60 flex-1">
        <p className="font-bold">{t.activity.connectTitle}</p>
        <p className="text-sm text-pencil">
          {github.configured ? t.activity.connectText : t.activity.notConfigured}
        </p>
      </div>
      {github.configured && (
        <Link href="/settings" className="btn btn-primary">
          {t.activity.connect}
        </Link>
      )}
    </div>
  );
}
