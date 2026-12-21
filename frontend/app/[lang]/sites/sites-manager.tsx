"use client";

import { useCallback, useEffect, useState } from "react";

import { EmptyState } from "@/components/empty-state";
import { GlobeIcon, PlusIcon } from "@/components/icons";
import { apiFetch } from "@/lib/api";
import { useFormat, useT } from "@/lib/i18n/provider";
import type { Client, Monitor, MonitorInput } from "@/lib/types";

import { SiteForm } from "./site-form";
import { CheckHistory, SiteStatusBadge } from "./site-status";
import { SkeletonSites } from "@/components/skeleton";

const REFRESH_MS = 60_000;

export function SitesManager() {
  const t = useT();
  const f = useFormat();
  const since = (iso: string | null) => (iso ? f.date(iso, "dayTime") : t.sites.never);
  const [monitors, setMonitors] = useState<Monitor[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setMonitors(await apiFetch<Monitor[]>("/monitors"));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial des données
    void load();
    apiFetch<Client[]>("/clients")
      .then(setClients)
      .catch(() => setClients([]));
    // Rafraîchit la liste toutes les minutes pour voir les nouvelles vérifications
    const timer = setInterval(() => void load(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  async function create(input: MonitorInput) {
    const created = await apiFetch<Monitor>("/monitors", {
      method: "POST",
      body: JSON.stringify(input),
    });
    setMonitors((list) => [created, ...list]);
    // Première vérification tout de suite, sans attendre la tâche des 5 minutes
    await act(created.id, () =>
      apiFetch<Monitor>(`/monitors/${created.id}/check`, { method: "POST" }),
    );
  }

  async function act(id: string, action: () => Promise<Monitor | void>) {
    setBusyId(id);
    try {
      const updated = await action();
      if (updated) {
        setMonitors((list) => list.map((m) => (m.id === id ? updated : m)));
      } else {
        setMonitors((list) => list.filter((m) => m.id !== id));
      }
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyId(null);
    }
  }

  function remove(monitor: Monitor) {
    if (!window.confirm(t.sites.confirmDelete(monitor.name))) {
      return;
    }
    void act(monitor.id, () => apiFetch<void>(`/monitors/${monitor.id}`, { method: "DELETE" }));
  }

  const downCount = monitors.filter((m) => m.is_active && m.status === "down").length;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[1fr_20rem]">
      <section aria-label={t.sites.listLabel} className="min-w-0 space-y-3">
        {error && (
          <p role="alert" className="error-text">
            {error}
          </p>
        )}
        {downCount > 0 ? (
          <p className="flex items-center gap-3 rounded-xl border border-overdue/30 bg-overdue-wash px-4 py-3 font-semibold text-overdue">
            <span aria-hidden="true" className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-overdue opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2.5 rounded-full bg-overdue" />
            </span>
            {t.sites.down(downCount)}
          </p>
        ) : (
          monitors.some((m) => m.is_active && m.status === "up") && (
            <p className="flex items-center gap-3 rounded-xl border border-paid/30 bg-paid-wash px-4 py-3 font-semibold text-paid">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-paid" />
              {t.sites.allUp}
            </p>
          )
        )}

        {loading ? (
          <SkeletonSites />
        ) : monitors.length === 0 ? (
          <EmptyState Icon={GlobeIcon} title={t.sites.emptyTitle}>
            {t.sites.emptyText}
          </EmptyState>
        ) : (
          <ul className="sheet divide-y divide-rule overflow-hidden">
            {monitors.map((monitor) => (
              <li
                key={monitor.id}
                className={`grid gap-4 border-l-4 p-5 sm:grid-cols-[1fr_auto] ${
                  !monitor.is_active
                    ? "border-l-rule"
                    : monitor.status === "down"
                      ? "border-l-overdue"
                      : monitor.status === "up"
                        ? "border-l-paid"
                        : "border-l-rule"
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-lg font-bold">{monitor.name}</p>
                    <SiteStatusBadge monitor={monitor} />
                  </div>
                  <a
                    href={monitor.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block truncate text-sm text-ink hover:underline"
                  >
                    {monitor.url}
                  </a>
                  <p className="text-sm text-pencil">
                    {monitor.client ? `${monitor.client.name} · ` : ""}
                    {t.sites.checked(since(monitor.last_checked_at))}
                    {monitor.status === "down" && monitor.last_error
                      ? ` · ${monitor.last_error}`
                      : ""}
                  </p>
                </div>

                <dl className="flex items-start gap-6 text-sm sm:justify-end">
                  <div>
                    <dt className="text-xs text-pencil">{t.sites.response}</dt>
                    <dd className="display text-xl font-bold">
                      {monitor.last_response_ms != null ? `${monitor.last_response_ms} ms` : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-pencil">{t.sites.uptime}</dt>
                    <dd className="display text-xl font-bold">
                      {monitor.uptime_percent != null
                        ? `${f.number(monitor.uptime_percent)}${f.locale === "fr" ? " " : ""}%`
                        : "—"}
                    </dd>
                  </div>
                </dl>

                <div className="sm:col-span-2">
                  <CheckHistory checks={monitor.recent_checks} />
                  <p className="mt-1 text-xs text-pencil">{t.sites.last4h}</p>
                </div>

                <div className="flex flex-wrap gap-1 sm:col-span-2">
                  <button
                    disabled={busyId === monitor.id}
                    onClick={() =>
                      act(monitor.id, () =>
                        apiFetch<Monitor>(`/monitors/${monitor.id}/check`, { method: "POST" }),
                      )
                    }
                    className="btn btn-secondary btn-sm"
                  >
                    {busyId === monitor.id ? t.sites.checking : t.sites.checkNow}
                  </button>
                  <button
                    disabled={busyId === monitor.id}
                    onClick={() =>
                      act(monitor.id, () =>
                        apiFetch<Monitor>(`/monitors/${monitor.id}`, {
                          method: "PATCH",
                          body: JSON.stringify({ is_active: !monitor.is_active }),
                        }),
                      )
                    }
                    className="btn btn-quiet btn-sm"
                  >
                    {monitor.is_active ? t.sites.pause : t.sites.resume}
                  </button>
                  <button
                    disabled={busyId === monitor.id}
                    onClick={() => remove(monitor)}
                    className="btn btn-quiet btn-sm hover:text-overdue"
                  >
                    {t.common.delete}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="new-site" className="sheet p-6 lg:sticky lg:top-6">
        <h2 id="new-site" className="mb-5 flex items-center gap-2 text-lg font-bold">
          <span className="grid size-8 place-items-center rounded-full bg-highlighter text-night">
            <PlusIcon size={16} />
          </span>
          {t.sites.newSite}
        </h2>
        <SiteForm clients={clients} onSubmit={create} />
      </section>
    </div>
  );
}
