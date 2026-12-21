"use client";

import { useCallback, useEffect, useState } from "react";

import { ExternalIcon, LogoutIcon, RefreshIcon } from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { apiFetch } from "@/lib/api";
import { useFormat, useT } from "@/lib/i18n/provider";
import type { Deploy, DeployProvider, DeployProviderState, DeployStatus, DeploysReport } from "@/lib/types";

import { DeployConnections } from "../settings/deploy-connections";

/** Couleur de chaque statut : la bande à gauche de la ligne et la pastille. */
/** Chaque service a sa couleur, pour le reconnaître d'un coup d'œil dans la liste. */
export const PROVIDER_TONE: Record<DeployProvider, string> = {
  vercel: "bg-graphite text-white",
  render: "bg-[#ece6ff] text-[#5b2fd6]",
};

type Filter = "all" | DeployProvider;

const TONE: Record<DeployStatus, { bar: string; chip: string }> = {
  failed: { bar: "bg-overdue", chip: "bg-overdue-wash text-overdue" },
  building: { bar: "bg-ink", chip: "bg-ink-wash text-ink" },
  ready: { bar: "bg-paid", chip: "bg-paid-wash text-paid" },
  canceled: { bar: "bg-rule", chip: "bg-paper text-pencil" },
};

export function DeploysView() {
  const t = useT();
  const [report, setReport] = useState<DeploysReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setReport(await apiFetch<DeploysReport>("/deploys"));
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

  const anyConnected = report?.providers.some((p) => p.connected) ?? false;
  const allConnected = report?.providers.every((p) => p.connected) ?? false;
  const deploys = (report?.deploys ?? []).filter((d) => filter === "all" || d.provider === filter);

  const list = report && anyConnected && (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Summary deploys={deploys} />
        <button type="button" onClick={() => void load()} disabled={loading} className="btn btn-quiet btn-sm">
          <RefreshIcon size={14} />
          {t.deploys.refresh}
        </button>
      </div>

      <ProviderFilter report={report} value={filter} onChange={setFilter} />

      {report.providers
        .filter((p) => p.connected && p.error)
        .map((p) => (
          <p key={p.provider} role="status" className="text-sm text-overdue">
            {t.deploys.serviceError(t.deploys.providers[p.provider].name)}
          </p>
        ))}

      {deploys.length === 0 ? (
        <p className="sheet px-6 py-10 text-center text-pencil">{t.deploys.empty}</p>
      ) : (
        <ol className={`sheet overflow-hidden ${loading ? "opacity-50" : ""}`}>
          {deploys.map((deploy) => (
            <DeployRow key={`${deploy.provider}-${deploy.id}`} deploy={deploy} />
          ))}
        </ol>
      )}
    </>
  );

  // Tout est connecté : les comptes passent dans une petite barre en haut, la liste prend toute la largeur
  if (report && allConnected) {
    return (
      <div className="space-y-6">
        <ConnectedBar providers={report.providers} onChange={() => void load()} />
        {error && (
          <p role="alert" className="error-text">
            {error}
          </p>
        )}
        {list}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[1fr_22rem]">
      <div className="min-w-0 space-y-6">
        {error && (
          <p role="alert" className="error-text">
            {error}
          </p>
        )}
        {!report && loading && <ListSkeleton label={t.deploys.loading} />}
        {report && !anyConnected && (
          <p className="sheet px-6 py-10 text-center text-pencil">{t.deploys.connectFirst}</p>
        )}
        {list}
      </div>

      <DeployConnections
        providers={report?.providers}
        configured={report?.configured}
        onChange={() => void load()}
      />
    </div>
  );
}

/** Les comptes connectés, en une ligne : nom du service, compte, et de quoi le déconnecter. */
function ConnectedBar({ providers, onChange }: { providers: DeployProviderState[]; onChange: () => void }) {
  const t = useT();
  const [busy, setBusy] = useState<DeployProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function disconnect(provider: DeployProvider) {
    setBusy(provider);
    setError(null);
    try {
      await apiFetch<void>(`/deploys/connections/${provider}`, { method: "DELETE" });
      onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="sheet flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 text-sm">
      <span className="font-semibold">{t.deploys.connectedAccounts}</span>
      {providers.map((p) => (
        <p key={p.provider} className="flex min-w-0 items-center gap-2 sm:border-l sm:border-rule sm:pl-5">
          <ProviderBadge provider={p.provider} />
          <span className="truncate text-pencil">{p.account}</span>
          <button
            type="button"
            onClick={() => void disconnect(p.provider)}
            disabled={busy !== null}
            aria-label={`${t.deploys.disconnect} ${t.deploys.providers[p.provider].name}`}
            className="btn btn-secondary btn-sm hover:border-overdue hover:text-overdue"
          >
            <LogoutIcon size={14} />
            {t.deploys.disconnect}
          </button>
        </p>
      ))}
      {error && (
        <p role="alert" className="error-text w-full">
          {error}
        </p>
      )}
    </div>
  );
}

/** Tous / Vercel / Render, avec le nombre de projets de chacun. */
function ProviderFilter({
  report,
  value,
  onChange,
}: {
  report: DeploysReport;
  value: Filter;
  onChange: (next: Filter) => void;
}) {
  const t = useT();
  const options: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: t.deploys.filterAll, count: report.deploys.length },
    ...report.providers
      .filter((p) => p.connected)
      .map((p) => ({
        id: p.provider,
        label: t.deploys.providers[p.provider].name,
        count: report.deploys.filter((d) => d.provider === p.provider).length,
      })),
  ];
  return (
    <div role="group" aria-label={t.deploys.filterLabel} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.id)}
            className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${
              active ? "border-night bg-night text-white" : "border-rule bg-sheet text-graphite hover:border-pencil"
            }`}
          >
            {o.label}
            <span className={`figures text-xs ${active ? "text-white/70" : "text-pencil"}`}>{o.count}</span>
          </button>
        );
      })}
    </div>
  );
}

function ProviderBadge({ provider }: { provider: DeployProvider }) {
  const t = useT();
  return (
    <span className={`rounded-md px-1.5 py-0.5 text-xs font-bold ${PROVIDER_TONE[provider]}`}>
      {t.deploys.providers[provider].name}
    </span>
  );
}

/** La phrase du haut : ce qui demande votre attention, en gros. */
function Summary({ deploys }: { deploys: Deploy[] }) {
  const t = useT();
  const failed = deploys.filter((d) => d.status === "failed").length;
  const building = deploys.filter((d) => d.status === "building").length;
  return (
    <div>
      <p
        className={`display text-3xl leading-tight font-bold sm:text-4xl ${
          failed > 0 ? "text-overdue" : "text-graphite"
        }`}
      >
        {failed > 0 ? t.deploys.failedCount(failed) : t.deploys.allGood}
        {building > 0 && (
          <span className="text-pencil"> {t.deploys.buildingCount(building)}</span>
        )}
      </p>
      <p className="mt-1 text-sm text-pencil">{t.deploys.projectsCount(deploys.length)}</p>
    </div>
  );
}

function DeployRow({ deploy }: { deploy: Deploy }) {
  const t = useT();
  const f = useFormat();
  const tone = TONE[deploy.status];

  return (
    <li className="relative flex flex-col gap-3 border-b border-rule py-4 pr-5 pl-7 last:border-b-0 sm:flex-row sm:items-center">
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${tone.bar}`} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="text-lg font-bold break-words">{deploy.project}</h3>
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone.chip}`}>
            {t.deploys.status[deploy.status]}
          </span>
          {!deploy.production && (
            <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold text-pencil">
              {t.deploys.preview}
            </span>
          )}
        </div>
        {deploy.commit_message && (
          <p className="mt-1 truncate text-sm" title={deploy.commit_message}>
            {deploy.commit_message.split("\n")[0]}
          </p>
        )}
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-pencil">
          <ProviderBadge provider={deploy.provider} />
          <span>
            {f.date(deploy.created_at, "dayTime")}
            {deploy.branch ? `, ${t.deploys.commitOn(deploy.branch)}` : ""}
            {deploy.commit_sha && (
              <>
                {", "}
                <code className="text-xs">{deploy.commit_sha.slice(0, 7)}</code>
              </>
            )}
          </span>
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        {deploy.logs_url && (
          <a
            href={deploy.logs_url}
            target="_blank"
            rel="noreferrer"
            className={`btn btn-sm ${deploy.status === "failed" ? "btn-primary" : "btn-secondary"}`}
          >
            {t.deploys.logs}
            <ExternalIcon size={13} />
          </a>
        )}
        {deploy.url && deploy.status === "ready" && (
          <a href={deploy.url} target="_blank" rel="noreferrer" className="btn btn-quiet btn-sm">
            {t.deploys.site}
            <ExternalIcon size={13} />
          </a>
        )}
      </div>
    </li>
  );
}

function ListSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-6">
      <Skeleton className="h-10 w-72" />
      <div className="sheet space-y-4 p-5">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}
