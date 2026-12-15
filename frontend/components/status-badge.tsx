import type { InvoiceStatus } from "@/lib/types";

const STYLES: Record<InvoiceStatus, { label: string; className: string }> = {
  draft: { label: "Brouillon", className: "border-rule text-pencil bg-sheet" },
  sent: { label: "Envoyée", className: "border-ink/30 text-ink bg-ink-wash" },
  paid: { label: "Payée", className: "border-paid/30 text-paid bg-paid-wash" },
  overdue: { label: "En retard", className: "border-overdue/30 text-overdue bg-overdue-wash" },
  cancelled: { label: "Annulée", className: "border-rule text-pencil/70 bg-paper line-through" },
};

export const STATUS_LABELS = Object.fromEntries(
  Object.entries(STYLES).map(([key, value]) => [key, value.label]),
) as Record<InvoiceStatus, string>;

export function StatusBadge({ status }: { status: InvoiceStatus }) {
  const style = STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.className}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {style.label}
    </span>
  );
}
