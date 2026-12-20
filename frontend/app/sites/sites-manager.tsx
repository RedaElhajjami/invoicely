"use client";

import { useCallback, useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";
import type { Client, Monitor, MonitorInput } from "@/lib/types";

import { SiteForm } from "./site-form";
import { CheckHistory, SiteStatusBadge } from "./site-status";
import { SkeletonSites } from "@/components/skeleton";

const REFRESH_MS = 60_000;

const DATE_TIME = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

function since(iso: string | null): string {
  return iso ? DATE_TIME.format(new Date(iso)) : "jamais";
}

export function SitesManager() {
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
    if (!window.confirm(`Arrêter de surveiller « ${monitor.name} » et effacer son historique ?`)) {
      return;
    }
    void act(monitor.id, () => apiFetch<void>(`/monitors/${monitor.id}`, { method: "DELETE" }));
  }

  const downCount = monitors.filter((m) => m.is_active && m.status === "down").length;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_20rem]">
      <section aria-label="Mes sites" className="min-w-0 space-y-3">
        {error && (
          <p role="alert" className="error-text">
            {error}
          </p>
        )}
        {downCount > 0 && (
          <p className="rounded border border-overdue/30 bg-overdue-wash px-4 py-3 text-sm font-semibold text-overdue">
            {downCount === 1 ? "1 site est hors ligne." : `${downCount} sites sont hors ligne.`}
          </p>
        )}

        {loading ? (
          <SkeletonSites />
        ) : monitors.length === 0 ? (
          <div className="sheet border-dashed p-10 text-center">
            <p className="font-semibold">Aucun site surveillé</p>
            <p className="mt-1 text-pencil">
              Ajoutez l&apos;adresse d&apos;un site que vous avez livré pour être prévenu s&apos;il
              tombe.
            </p>
          </div>
        ) : (
          <ul className="sheet divide-y divide-rule">
            {monitors.map((monitor) => (
              <li key={monitor.id} className="grid gap-4 p-5 sm:grid-cols-[1fr_auto]">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{monitor.name}</p>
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
                    Vérifié : {since(monitor.last_checked_at)}
                    {monitor.status === "down" && monitor.last_error
                      ? ` · ${monitor.last_error}`
                      : ""}
                  </p>
                </div>

                <dl className="flex items-start gap-6 text-sm sm:justify-end">
                  <div>
                    <dt className="text-xs text-pencil">Réponse</dt>
                    <dd className="figures font-semibold">
                      {monitor.last_response_ms != null ? `${monitor.last_response_ms} ms` : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-pencil">Disponibilité</dt>
                    <dd className="figures font-semibold">
                      {monitor.uptime_percent != null
                        ? `${monitor.uptime_percent.toLocaleString("fr-FR")} %`
                        : "—"}
                    </dd>
                  </div>
                </dl>

                <div className="sm:col-span-2">
                  <CheckHistory checks={monitor.recent_checks} />
                  <p className="mt-1 text-xs text-pencil">Les 4 dernières heures</p>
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
                    {busyId === monitor.id ? "Vérification…" : "Vérifier maintenant"}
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
                    {monitor.is_active ? "Mettre en pause" : "Reprendre"}
                  </button>
                  <button
                    disabled={busyId === monitor.id}
                    onClick={() => remove(monitor)}
                    className="btn btn-quiet btn-sm hover:text-overdue"
                  >
                    Supprimer
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="new-site" className="sheet p-6 lg:sticky lg:top-6">
        <h2 id="new-site" className="mb-5 text-lg font-bold">
          Nouveau site
        </h2>
        <SiteForm clients={clients} onSubmit={create} />
      </section>
    </div>
  );
}
