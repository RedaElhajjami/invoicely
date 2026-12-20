import type { Monitor, MonitorCheck } from "@/lib/types";

type Look = { label: string; className: string };

function look(monitor: Monitor): Look {
  if (!monitor.is_active)
    return { label: "En pause", className: "border-rule text-pencil bg-paper" };
  switch (monitor.status) {
    case "up":
      return { label: "En ligne", className: "border-paid/30 text-paid bg-paid-wash" };
    case "down":
      return { label: "Hors ligne", className: "border-overdue/30 text-overdue bg-overdue-wash" };
    default:
      return { label: "En attente", className: "border-rule text-pencil bg-sheet" };
  }
}

/** Pastille d'état du site (même forme que les statuts de facture). */
export function SiteStatusBadge({ monitor }: { monitor: Monitor }) {
  const { label, className } = look(monitor);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${className}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

const TIME = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });

function checkTitle(check: MonitorCheck): string {
  const at = TIME.format(new Date(check.checked_at));
  if (check.is_up) return `${at} : en ligne (${check.response_ms ?? "?"} ms)`;
  return `${at} : hors ligne (${check.error ?? "erreur"})`;
}

/**
 * Historique des dernières vérifications : un trait par vérification, la plus ancienne à gauche.
 * Vert = en ligne, rouge = hors ligne. La hauteur suit le temps de réponse.
 */
export function CheckHistory({ checks, slots = 48 }: { checks: MonitorCheck[]; slots?: number }) {
  const ordered = [...checks].slice(0, slots).reverse();
  const empty = slots - ordered.length;
  const slowest = Math.max(1000, ...ordered.map((c) => c.response_ms ?? 0));
  const down = ordered.filter((c) => !c.is_up).length;

  return (
    <div
      role="img"
      aria-label={
        ordered.length === 0
          ? "Pas encore de vérification"
          : `${ordered.length} dernières vérifications, ${down} hors ligne`
      }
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
