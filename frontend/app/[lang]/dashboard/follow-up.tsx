"use client";

import Link from "next/link";

import { daysFromToday } from "@/lib/dates";
import { useFormat, useT } from "@/lib/i18n/provider";
import type { InvoiceSummary } from "@/lib/types";

const ORDER = { overdue: 0, sent: 1, draft: 2 } as const;

/**
 * « À suivre » : les factures qui attendent quelque chose de vous ou de votre client.
 * D'abord les retards (à relancer), puis les envoyées par échéance, puis les brouillons.
 */
export function FollowUp({ invoices, limit = 5 }: { invoices: InvoiceSummary[]; limit?: number }) {
  const t = useT();
  const f = useFormat();

  const rows = invoices
    .filter((inv): inv is InvoiceSummary & { status: keyof typeof ORDER } => inv.status in ORDER)
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.due_date.localeCompare(b.due_date))
    .slice(0, limit);

  return (
    <section aria-labelledby="follow-up-title" className="sheet p-5 sm:p-6">
      <h2 id="follow-up-title" className="text-lg font-bold">
        {t.dashboard.followUp}
      </h2>

      {rows.length === 0 ? (
        <p className="mt-3 text-pencil">{t.dashboard.followUpEmpty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-rule">
          {rows.map((inv) => {
            const days = daysFromToday(inv.due_date);
            const late = inv.status === "overdue";
            const detail =
              inv.status === "draft"
                ? t.dashboard.draftReady
                : late
                  ? t.dashboard.lateBy(Math.max(1, -days))
                  : t.dashboard.dueIn(Math.max(0, days));
            const action =
              inv.status === "draft"
                ? t.dashboard.actionSend
                : late
                  ? t.dashboard.actionRemind
                  : t.dashboard.actionView;
            return (
              <li key={inv.id} className="flex items-center gap-4 py-3">
                {/* L'échéance, comme sur un agenda */}
                <div className="w-11 shrink-0 text-center leading-none" aria-hidden="true">
                  <span className={`display block text-2xl font-bold ${late ? "text-overdue" : ""}`}>
                    {Number(inv.due_date.slice(8, 10))}
                  </span>
                  <span className="text-xs font-semibold text-pencil">
                    {f.date(inv.due_date, "month")}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{inv.client?.name ?? t.common.deletedClient}</p>
                  <p className={`truncate text-sm ${late ? "text-overdue" : "text-pencil"}`}>
                    <span className="figures">{inv.number}</span>, {detail.toLowerCase()}
                  </p>
                </div>
                <span className="figures hidden font-bold whitespace-nowrap sm:block">
                  {f.money(inv.total, inv.currency)}
                </span>
                <Link
                  href={`/invoices/${inv.id}`}
                  className={`btn btn-sm ${late ? "btn-primary" : "btn-secondary"}`}
                >
                  {action}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
