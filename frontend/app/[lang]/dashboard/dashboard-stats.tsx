"use client";

import Link from "next/link";
import { useEffect, useState, type ComponentType, type ReactNode } from "react";

import { BoardIcon, ClientsIcon, GlobeIcon } from "@/components/icons";
import { RevenueChart } from "@/components/revenue-chart";
import { Skeleton, SkeletonStats } from "@/components/skeleton";
import { apiFetch } from "@/lib/api";
import { useFormat, useT } from "@/lib/i18n/provider";
import type { Client, DashboardStats, InvoiceSummary, Monitor, Task } from "@/lib/types";

import { FollowUp } from "./follow-up";
import { Timeline } from "./timeline";

type Extras = { sitesUp: number; sitesDown: number; sites: number; tasks: number; clients: number };

/** Le tableau de bord : une phrase qui résume l'argent attendu, l'échéancier, puis le détail. */
export function DashboardStatsView() {
  const t = useT();
  const f = useFormat();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [invoices, setInvoices] = useState<InvoiceSummary[] | null>(null);
  const [extras, setExtras] = useState<Extras | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));
    apiFetch<DashboardStats>("/dashboard/stats").then(setStats).catch(fail);
    apiFetch<InvoiceSummary[]>("/invoices").then(setInvoices).catch(fail);
    // Les résumés du bas ne bloquent pas la page : en cas d'erreur, ils restent vides
    Promise.all([
      apiFetch<Monitor[]>("/monitors").catch(() => [] as Monitor[]),
      apiFetch<Task[]>("/tasks").catch(() => [] as Task[]),
      apiFetch<Client[]>("/clients").catch(() => [] as Client[]),
    ]).then(([monitors, tasks, clients]) => {
      const active = monitors.filter((m) => m.is_active);
      setExtras({
        sites: active.length,
        sitesUp: active.filter((m) => m.status === "up").length,
        sitesDown: active.filter((m) => m.status === "down").length,
        tasks: tasks.filter((task) => task.status === "in_progress").length,
        clients: clients.length,
      });
    });
  }, []);

  if (error) {
    return (
      <p role="alert" className="error-text">
        {error}
      </p>
    );
  }
  if (!stats || !invoices) return <DashboardSkeleton />;

  // La devise principale : celle où vous avez le plus facturé
  const main = [...stats.totals].sort((a, b) => b.invoiced - a.invoiced)[0] ?? {
    currency: "EUR",
    invoiced: 0,
    paid: 0,
    pending: 0,
    overdue: 0,
  };
  const expected = main.pending + main.overdue;
  const toCollect = stats.counts.sent + stats.counts.overdue;
  const months = stats.monthly.find((m) => m.currency === main.currency)?.months ?? [];
  const thisMonth = months.at(-1)?.paid ?? 0;

  return (
    <div className="space-y-6">
      {/* La phrase d'accueil : ce que vous attendez, en grand */}
      <section aria-live="polite" className="max-w-4xl pb-2">
        <h1 className="display text-[clamp(2.4rem,1.4rem+3.6vw,4rem)] leading-[1.02] font-bold">
          {expected > 0 ? (
            <>
              {t.dashboard.headlineBefore}
              <span className="highlight whitespace-nowrap">
                {f.moneyShort(expected, main.currency)}
                {t.dashboard.headlineAfter}
              </span>
              <br />
              {t.dashboard.headlineCount(toCollect)}
            </>
          ) : (
            t.dashboard.nothingDue
          )}
        </h1>
        <p className="mt-4 text-lg text-pencil">
          {stats.counts.sent + stats.counts.paid + stats.counts.overdue === 0
            ? t.dashboard.summaryEmpty
            : t.dashboard.paidThisMonth(f.moneyShort(thisMonth, main.currency))}{" "}
          {main.overdue > 0 && (
            <span className="font-semibold text-overdue">
              {t.dashboard.overdueNote(
                f.moneyShort(main.overdue, main.currency),
                stats.counts.overdue,
              )}
            </span>
          )}
        </p>
      </section>

      <Timeline invoices={invoices} />

      <div className="grid items-start gap-6 xl:grid-cols-[1.15fr_1fr] [&>*]:min-w-0">
        <FollowUp invoices={invoices} />
        {stats.monthly.map((m) => (
          <RevenueChart key={m.currency} data={m} />
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-3">
        <Summary href="/sites" Icon={GlobeIcon} tone={extras?.sitesDown ? "bg-overdue" : "bg-paid"}>
          {extras &&
            (extras.sites === 0 ? (
              <span className="text-pencil">{t.dashboard.noSites}</span>
            ) : (
              <>
                <Count n={extras.sitesUp} /> {t.dashboard.sitesSummary(extras.sitesUp, extras.sitesDown)}
              </>
            ))}
        </Summary>
        <Summary href="/projects" Icon={BoardIcon} tone="bg-highlighter">
          {extras && (
            <>
              <Count n={extras.tasks} /> {t.dashboard.tasksSummary(extras.tasks)}
            </>
          )}
        </Summary>
        <Summary href="/clients" Icon={ClientsIcon} tone="bg-ink">
          {extras && (
            <>
              <Count n={extras.clients} /> {t.dashboard.clientsSummary(extras.clients)}
            </>
          )}
        </Summary>
      </div>
    </div>
  );
}

function Count({ n }: { n: number }) {
  return <span className="display mr-1 text-2xl font-bold text-graphite">{n}</span>;
}

/** Un résumé d'une autre partie de l'app, cliquable. */
function Summary({
  href,
  Icon,
  tone,
  children,
}: {
  href: string;
  Icon: ComponentType<{ size?: number }>;
  tone: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="sheet group flex min-h-16 items-center gap-3 px-5 py-3 text-pencil transition-colors hover:border-ink"
    >
      <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${tone}`} />
      <span className="flex-1">{children ?? <Skeleton className="h-4 w-32" />}</span>
      <span className="text-rule transition-colors group-hover:text-ink">
        <Icon size={18} />
      </span>
    </Link>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="max-w-3xl space-y-4 pb-2">
        <Skeleton className="h-14 w-4/5" />
        <Skeleton className="h-14 w-3/5" />
        <Skeleton className="h-5 w-2/5" />
      </div>
      <SkeletonStats />
    </div>
  );
}
