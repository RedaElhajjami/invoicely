"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { GitHubMark } from "@/app/settings/github-connection";
import { apiFetch } from "@/lib/api";
import { centsToInput, formatMoney, lineAmount, parseMoney, parseQuantity } from "@/lib/money";
import type { GitHubRepo, GitHubStatus, TimeSuggestions } from "@/lib/types";
import { SkeletonLines } from "@/components/skeleton";

/** Une ligne prête à être ajoutée au formulaire de facture (mêmes champs texte). */
export type ImportedRow = { description: string; quantity: string; unitPrice: string };

type Period = "this-week" | "last-week" | "custom";

type Proposal = {
  checked: boolean;
  description: string;
  hours: string;
  prUrl: string | null;
  commits: TimeSuggestions["items"][number]["commits"];
};

/** "2026-12-20" en heure locale (toISOString décalerait la date selon le fuseau). */
function localIso(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Lundi et dimanche de la semaine (décalée de `weeksAgo` semaines). */
function weekRange(weeksAgo: number): { since: string; until: string } {
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) - 7 * weeksAgo);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { since: localIso(monday), until: localIso(sunday) };
}

function hoursLabel(hours: string): string {
  return hours.replace(".", ",").replace(/,00$/, "").replace(/(,\d)0$/, "$1");
}

/**
 * Panneau « Importer depuis GitHub » du formulaire de facture :
 * choisit un dépôt et une période, propose des lignes (temps estimé d'après les commits),
 * le freelancer coche et ajuste, puis les lignes sont ajoutées à la facture.
 */
export function GitHubImport({
  currency,
  onAdd,
  onClose,
}: {
  currency: string;
  onAdd: (rows: ImportedRow[]) => void;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<GitHubStatus | null>(null);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [repo, setRepo] = useState("");
  const [period, setPeriod] = useState<Period>("this-week");
  const [custom, setCustom] = useState(() => weekRange(0));
  const [rate, setRate] = useState("");
  const [proposals, setProposals] = useState<Proposal[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<GitHubStatus>("/github/status")
      .then((s) => {
        setStatus(s);
        if (s.connected) {
          return apiFetch<GitHubRepo[]>("/github/repos").then((list) => {
            setRepos(list);
            setRepo((current) => current || (list[0]?.full_name ?? ""));
          });
        }
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const range =
    period === "this-week" ? weekRange(0) : period === "last-week" ? weekRange(1) : custom;

  async function analyse() {
    if (!repo) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        repo,
        since: range.since,
        until: range.until,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      const result = await apiFetch<TimeSuggestions>(`/github/suggestions?${params}`);
      setProposals(
        result.items.map((item) => ({
          checked: true,
          description: item.description,
          hours: hoursLabel(item.hours),
          prUrl: item.pr_url,
          commits: item.commits,
        })),
      );
      if (result.hourly_rate > 0 && !rate) {
        setRate(centsToInput(result.hourly_rate));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  function update(index: number, patch: Partial<Proposal>) {
    setProposals((current) =>
      current ? current.map((p, i) => (i === index ? { ...p, ...patch } : p)) : current,
    );
  }

  const rateCents = parseMoney(rate);
  const selected = (proposals ?? []).filter((p) => p.checked);
  const totalCents = selected.reduce((sum, p) => {
    const q = parseQuantity(p.hours);
    return sum + (q !== null && rateCents !== null ? lineAmount(q, rateCents) : 0);
  }, 0);

  function add() {
    setError(null);
    if (rateCents === null) {
      setError("Indique ton taux horaire (ex. 45 ou 45,50)");
      return;
    }
    for (const p of selected) {
      const q = parseQuantity(p.hours);
      if (!p.description.trim() || q === null || q === 0) {
        setError("Chaque ligne cochée a besoin d'une description et d'un nombre d'heures");
        return;
      }
    }
    onAdd(
      selected.map((p) => ({
        description: p.description.trim(),
        quantity: p.hours,
        unitPrice: centsToInput(rateCents),
      })),
    );
  }

  return (
    <section aria-labelledby="github-import" className="sheet space-y-5 border-ink p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 id="github-import" className="flex items-center gap-2 text-lg font-bold">
          <GitHubMark size={18} />
          Importer le temps depuis GitHub
        </h2>
        <button type="button" onClick={onClose} className="btn btn-quiet btn-sm">
          Fermer
        </button>
      </div>

      {status === null && !error && <SkeletonLines label="Chargement de GitHub" count={2} />}

      {status && !status.connected && (
        <p className="text-sm text-pencil">
          Connectez d&apos;abord votre compte GitHub dans{" "}
          <Link href="/settings" className="font-semibold text-ink hover:underline">
            Réglages
          </Link>
          .
        </p>
      )}

      {status?.connected && (
        <>
          <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
            <label className="field">
              Dépôt
              <select value={repo} onChange={(e) => setRepo(e.target.value)} className="input">
                {repos.length === 0 && <option value="">Aucun dépôt</option>}
                {repos.map((r) => (
                  <option key={r.full_name} value={r.full_name}>
                    {r.full_name}
                    {r.private ? " (privé)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Période
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as Period)}
                className="input"
              >
                <option value="this-week">Cette semaine</option>
                <option value="last-week">La semaine dernière</option>
                <option value="custom">Dates précises</option>
              </select>
            </label>
            {period === "custom" && (
              <>
                <label className="field">
                  Du
                  <input
                    type="date"
                    value={custom.since}
                    onChange={(e) => setCustom((c) => ({ ...c, since: e.target.value }))}
                    className="input figures"
                  />
                </label>
                <label className="field">
                  Au
                  <input
                    type="date"
                    value={custom.until}
                    onChange={(e) => setCustom((c) => ({ ...c, until: e.target.value }))}
                    className="input figures"
                  />
                </label>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={analyse}
            disabled={loading || !repo}
            className="btn btn-secondary btn-sm"
          >
            {loading ? "Lecture des commits…" : "Proposer des lignes"}
          </button>
        </>
      )}

      {proposals !== null && proposals.length === 0 && (
        <p className="text-sm text-pencil">
          Aucun commit de votre part sur ce dépôt pendant cette période.
        </p>
      )}

      {proposals !== null && proposals.length > 0 && (
        <div className="space-y-4 border-t border-rule pt-4">
          <p className="text-sm text-pencil">
            Temps estimé d&apos;après l&apos;écart entre vos commits (30 min pour le premier de chaque
            session), arrondi au quart d&apos;heure. Ajustez si besoin.
          </p>
          <ul className="divide-y divide-rule">
            {proposals.map((p, index) => (
              <li key={index} className="grid grid-cols-[1.5rem_1fr_5.5rem] items-start gap-3 py-3">
                <input
                  type="checkbox"
                  checked={p.checked}
                  onChange={(e) => update(index, { checked: e.target.checked })}
                  aria-label={`Inclure la ligne ${index + 1}`}
                  className="mt-3 size-4 accent-ink"
                />
                <div className="min-w-0 space-y-1">
                  <input
                    aria-label={`Ligne ${index + 1} : description`}
                    value={p.description}
                    onChange={(e) => update(index, { description: e.target.value })}
                    className="input"
                  />
                  <details className="text-xs text-pencil">
                    <summary className="cursor-pointer hover:text-graphite">
                      {p.commits.length} commit{p.commits.length > 1 ? "s" : ""}
                      {p.prUrl && (
                        <>
                          {" · "}
                          <a
                            href={p.prUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-ink hover:underline"
                          >
                            voir la PR
                          </a>
                        </>
                      )}
                    </summary>
                    <ul className="mt-1 space-y-0.5">
                      {p.commits.map((c) => (
                        <li key={c.sha} className="truncate">
                          <a href={c.url} target="_blank" rel="noreferrer" className="hover:underline">
                            <span className="figures">{c.sha.slice(0, 7)}</span> {c.message}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
                <label className="sr-only" htmlFor={`hours-${index}`}>
                  Ligne {index + 1} : heures
                </label>
                <div className="flex items-center gap-1">
                  <input
                    id={`hours-${index}`}
                    inputMode="decimal"
                    value={p.hours}
                    onChange={(e) => update(index, { hours: e.target.value })}
                    className="input figures text-right"
                  />
                  <span className="text-sm text-pencil">h</span>
                </div>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-end justify-between gap-4 border-t border-rule pt-4">
            <label className="field w-40">
              Taux horaire
              <input
                inputMode="decimal"
                placeholder="Ex. 45,00"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="input figures"
              />
            </label>
            <div className="flex items-center gap-4">
              <span className="figures text-sm text-pencil">
                {selected.length} ligne{selected.length > 1 ? "s" : ""} ·{" "}
                <span className="font-semibold text-graphite">{formatMoney(totalCents, currency)}</span>
              </span>
              <button
                type="button"
                onClick={add}
                disabled={selected.length === 0}
                className="btn btn-primary btn-sm"
              >
                Ajouter à la facture
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
    </section>
  );
}
