"use client";

import { useCallback, useEffect, useState } from "react";

import { ExternalIcon, RefreshIcon } from "@/components/icons";
import { Skeleton } from "@/components/skeleton";
import { apiFetch } from "@/lib/api";
import { useFormat, useT } from "@/lib/i18n/provider";
import type { Deploy, DeployStatus, DeploysReport } from "@/lib/types";

import { DeployConnections } from "../settings/deploy-connections";

/** Couleur de chaque statut : la bande à gauche de la ligne et la pastille. */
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

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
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

        {report && anyConnected && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <Summary deploys={report.deploys} />
              <button
                type="button"
                onClick={() => void load()}
                disabled={loading}
                className="btn btn-quiet btn-sm"
              >
                <RefreshIcon size={14} />
                {t.deploys.refresh}
              </button>
            </div>

            {report.providers
              .filter((p) => p.connected && p.error)
              .map((p) => (
                <p key={p.provider} role="status" className="text-sm text-overdue">
                  {t.deploys.serviceError(t.deploys.providers[p.provider].name)}
                </p>
              ))}

            {report.deploys.length === 0 ? (
              <p className="sheet px-6 py-10 text-center text-pencil">{t.deploys.empty}</p>
            ) : (
              <ol className={`sheet overflow-hidden ${loading ? "opacity-50" : ""}`}>
                {report.deploys.map((deploy) => (
                  <DeployRow key={`${deploy.provider}-${deploy.id}`} deploy={deploy} />
                ))}
              </ol>
            )}
          </>
        )}
      </div>

      <DeployConnections
        providers={report?.providers}
        configured={report?.configured}
        onChange={() => void load()}
      />
    </div>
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
  const provider = t.deploys.providers[deploy.provider].name;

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
        <p className="mt-1 text-sm text-pencil">
          {provider}, {f.date(deploy.created_at, "dayTime")}
          {deploy.branch ? `, ${t.deploys.commitOn(deploy.branch)}` : ""}
          {deploy.commit_sha && (
            <>
              {", "}
              <code className="text-xs">{deploy.commit_sha.slice(0, 7)}</code>
            </>
          )}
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
