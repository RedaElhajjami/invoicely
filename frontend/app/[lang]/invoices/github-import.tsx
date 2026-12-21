"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { GitHubMark } from "@/components/github-mark";
import { apiFetch } from "@/lib/api";
import { useFormat, useT } from "@/lib/i18n/provider";
import { lineAmount, parseMoney, parseQuantity } from "@/lib/money";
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
  const t = useT();
  const f = useFormat();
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
          hours: f.decimal(item.hours),
          prUrl: item.pr_url,
          commits: item.commits,
        })),
      );
      if (result.hourly_rate > 0 && !rate) {
        setRate(f.toInput(result.hourly_rate));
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
      setError(t.github.rateMissing);
      return;
    }
    for (const p of selected) {
      const q = parseQuantity(p.hours);
      if (!p.description.trim() || q === null || q === 0) {
        setError(t.github.lineMissing);
        return;
      }
    }
    onAdd(
      selected.map((p) => ({
        description: p.description.trim(),
        quantity: p.hours,
        unitPrice: f.toInput(rateCents),
      })),
    );
  }

  return (
    <section aria-labelledby="github-import" className="sheet space-y-5 border-ink p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 id="github-import" className="flex items-center gap-2 text-lg font-bold">
          <GitHubMark size={18} />
          {t.github.importTitle}
        </h2>
        <button type="button" onClick={onClose} className="btn btn-quiet btn-sm">
          {t.common.close}
        </button>
      </div>

      {status === null && !error && <SkeletonLines label={t.github.loading} count={2} />}

      {status && !status.connected && (
        <p className="text-sm text-pencil">
          {t.github.connectFirst}{" "}
          <Link href="/settings" className="font-semibold text-ink hover:underline">
            {t.nav.settings}
          </Link>
          .
        </p>
      )}

      {status?.connected && (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-[1fr_12rem]">
            <label className="field">
              {t.github.repo}
              <select value={repo} onChange={(e) => setRepo(e.target.value)} className="input">
                {repos.length === 0 && <option value="">{t.github.noRepo}</option>}
                {repos.map((r) => (
                  <option key={r.full_name} value={r.full_name}>
                    {r.full_name}
                    {r.private ? t.github.private : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              {t.github.period}
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as Period)}
                className="input"
              >
                <option value="this-week">{t.github.thisWeek}</option>
                <option value="last-week">{t.github.lastWeek}</option>
                <option value="custom">{t.github.custom}</option>
              </select>
            </label>
            {period === "custom" && (
              <>
                <label className="field">
                  {t.github.from}
                  <input
                    type="date"
                    value={custom.since}
                    onChange={(e) => setCustom((c) => ({ ...c, since: e.target.value }))}
                    className="input figures"
                  />
                </label>
                <label className="field">
                  {t.github.to}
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
            {loading ? t.github.reading : t.github.propose}
          </button>
        </>
      )}

      {proposals !== null && proposals.length === 0 && (
        <p className="text-sm text-pencil">{t.github.noCommits}</p>
      )}

      {proposals !== null && proposals.length > 0 && (
        <div className="space-y-4 border-t border-rule pt-4">
          <p className="text-sm text-pencil">{t.github.estimate}</p>
          <ul className="divide-y divide-rule">
            {proposals.map((p, index) => (
              <li key={index} className="grid grid-cols-[1.5rem_1fr_5.5rem] items-start gap-3 py-3">
                <input
                  type="checkbox"
                  checked={p.checked}
                  onChange={(e) => update(index, { checked: e.target.checked })}
                  aria-label={t.github.include(index + 1)}
                  className="mt-3 size-4 accent-ink"
                />
                <div className="min-w-0 space-y-1">
                  <input
                    aria-label={t.invoiceForm.lineField(index + 1, t.invoiceForm.description)}
                    value={p.description}
                    onChange={(e) => update(index, { description: e.target.value })}
                    className="input"
                  />
                  <details className="text-xs text-pencil">
                    <summary className="cursor-pointer hover:text-graphite">
                      {t.github.commits(p.commits.length)}
                      {p.prUrl && (
                        <>
                          {" · "}
                          <a
                            href={p.prUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-ink hover:underline"
                          >
                            {t.github.seePr}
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
                  {t.github.hours(index + 1)}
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
              {t.github.hourlyRate}
              <input
                inputMode="decimal"
                placeholder={t.common.rateExample}
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="input figures"
              />
            </label>
            <div className="flex items-center gap-4">
              <span className="figures text-sm text-pencil">
                {t.github.lines(selected.length)} ·{" "}
                <span className="font-semibold text-graphite">{f.money(totalCents, currency)}</span>
              </span>
              <button
                type="button"
                onClick={add}
                disabled={selected.length === 0}
                className="btn btn-primary btn-sm"
              >
                {t.github.addToInvoice}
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
