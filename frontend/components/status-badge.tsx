"use client";

import { useT } from "@/lib/i18n/provider";
import type { InvoiceStatus } from "@/lib/types";

export const STATUS_STYLES: Record<InvoiceStatus, string> = {
  draft: "border-rule text-pencil bg-sheet",
  sent: "border-ink/30 text-ink bg-ink-wash",
  paid: "border-paid/30 text-paid bg-paid-wash",
  overdue: "border-overdue/30 text-overdue bg-overdue-wash",
  cancelled: "border-rule text-pencil/70 bg-paper line-through",
};

export function StatusBadge({ status }: { status: InvoiceStatus }) {
  const t = useT();
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[status]}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {t.status[status]}
    </span>
  );
}
