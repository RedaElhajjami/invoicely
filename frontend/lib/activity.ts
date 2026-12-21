// Périodes de la page Activité et texte du résumé à copier (Slack, Discord, email au prof…).

import type { Dictionary } from "@/lib/i18n";
import type { ActivityReport } from "@/lib/types";

export type Period = "today" | "yesterday" | "week" | "month";
export const PERIODS: Period[] = ["today", "yesterday", "week", "month"];

/** Date locale au format de l'API ("2026-12-21"). */
export function isoDay(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function shift(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** Premier et dernier jour (inclus) de la période. */
export function periodRange(period: Period, now = new Date()): { since: string; until: string } {
  switch (period) {
    case "today":
      return { since: isoDay(now), until: isoDay(now) };
    case "yesterday":
      return { since: isoDay(shift(now, -1)), until: isoDay(shift(now, -1)) };
    case "week":
      return { since: isoDay(shift(now, -6)), until: isoDay(now) };
    case "month":
      return { since: isoDay(shift(now, -29)), until: isoDay(now) };
  }
}

/** Le résumé en texte simple, une puce par ligne. */
export function summaryText(report: ActivityReport, periodLabel: string, t: Dictionary): string {
  const a = t.activity;
  const lines = [a.summaryTitle(periodLabel), ""];
  for (const repo of report.repos) {
    lines.push(a.summaryRepo(repo.repo, a.duration(repo.minutes), repo.commits_count));
    for (const pull of repo.pulls_merged) lines.push(`- ${a.summaryMerged(pull.number, pull.title)}`);
    for (const pull of repo.pulls_opened.filter((p) => !p.merged_at))
      lines.push(`- ${a.summaryOpened(pull.number, pull.title)}`);
    const messages = repo.days.flatMap((d) => d.commits.map((c) => c.message));
    for (const message of [...new Set(messages)].slice(0, 6)) lines.push(`- ${message}`);
    lines.push("");
  }
  if (report.tasks_done.length > 0) {
    lines.push(a.summaryTasks);
    for (const task of report.tasks_done)
      lines.push(`- ${task.title}${task.board ? ` (${task.board})` : ""}`);
  }
  return lines.join("\n").trim();
}
