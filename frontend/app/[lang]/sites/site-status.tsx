"use client";

import { useFormat, useT } from "@/lib/i18n/provider";
import type { Monitor, MonitorCheck } from "@/lib/types";

type Look = "paused" | "up" | "offline" | "pending";

const CLASSES: Record<Look, string> = {
  paused: "border-rule text-pencil bg-paper",
  up: "border-paid/30 text-paid bg-paid-wash",
  offline: "border-overdue/30 text-overdue bg-overdue-wash",
  pending: "border-rule text-pencil bg-sheet",
};

function look(monitor: Monitor): Look {
  if (!monitor.is_active) return "paused";
  if (monitor.status === "up") return "up";
  if (monitor.status === "down") return "offline";
  return "pending";
}

/** Pastille d'état du site (même forme que les statuts de facture). */
export function SiteStatusBadge({ monitor }: { monitor: Monitor }) {
  const t = useT();
  const state = look(monitor);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${CLASSES[state]}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {t.sites[state]}
    </span>
  );
}

/**
 * Historique des dernières vérifications : un trait par vérification, la plus ancienne à gauche.
 * Vert = en ligne, rouge = hors ligne. La hauteur suit le temps de réponse.
 */
export function CheckHistory({ checks, slots = 48 }: { checks: MonitorCheck[]; slots?: number }) {
  const t = useT();
  const f = useFormat();
  const ordered = [...checks].slice(0, slots).reverse();
  const empty = slots - ordered.length;
  const slowest = Math.max(1000, ...ordered.map((c) => c.response_ms ?? 0));
  const down = ordered.filter((c) => !c.is_up).length;

  function checkTitle(check: MonitorCheck): string {
    const at = f.date(check.checked_at, "time");
    return check.is_up
      ? t.sites.checkUp(at, String(check.response_ms ?? "?"))
      : t.sites.checkDown(at, check.error ?? t.sites.error);
  }

  return (
    <div
      role="img"
      aria-label={ordered.length === 0 ? t.sites.noCheck : t.sites.checksSummary(ordered.length, down)}
      className="flex h-8 items-end gap-px"
    >
      {Array.from({ length: empty }, (_, i) => (
        <span key={`empty-${i}`} className="h-1 w-1 shrink-0 rounded-sm bg-rule" />
      ))}
      {ordered.map((check) => {
        const height = check.is_up
          ? Math.max(20, Math.round(((check.response_ms ?? 0) / slowest) * 100))
          : 100;
        return (
          <span
            key={check.checked_at}
            title={checkTitle(check)}
            style={{ height: `${height}%` }}
            className={`w-1 shrink-0 rounded-sm ${check.is_up ? "bg-paid/70" : "bg-overdue"}`}
          />
        );
      })}
    </div>
  );
}
