"use client";

import { useEffect, useState, type FormEvent } from "react";

import { RocketIcon } from "@/components/icons";
import { SkeletonLines } from "@/components/skeleton";
import { apiFetch } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";
import type { DeployProvider, DeployProviderState, DeploysReport } from "@/lib/types";

type Props = {
  /** États déjà chargés (page Déploiements). Sans eux, le composant les charge lui-même. */
  providers?: DeployProviderState[];
  configured?: boolean;
  /** Appelé après une connexion ou une déconnexion. */
  onChange?: () => void;
};

/** Carte « Vercel et Render » : coller un token par service, ou le retirer. */
export function DeployConnections({ providers, configured, onChange }: Props) {
  const t = useT();
  const [loaded, setLoaded] = useState<DeploysReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (providers) return;
    apiFetch<DeploysReport>("/deploys")
      .then(setLoaded)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [providers]);

  const states = providers ?? loaded?.providers;
  const canStore = configured ?? loaded?.configured;

  function update(next: DeployProviderState) {
    setLoaded((r) =>
      r ? { ...r, providers: r.providers.map((p) => (p.provider === next.provider ? next : p)) } : r,
    );
    onChange?.();
  }

  return (
    <section aria-labelledby="deploy-connections-title" className="sheet space-y-5 p-6">
      <div className="flex items-center gap-3">
        <span className="grid size-8 place-items-center rounded-full bg-night text-white">
          <RocketIcon size={16} />
        </span>
        <h2 id="deploy-connections-title" className="text-lg font-bold">
          {t.deploys.connectionsTitle}
        </h2>
      </div>
      <p className="text-sm text-pencil">{t.deploys.connectionsIntro}</p>

      {!states && !error && <SkeletonLines label={t.deploys.loading} count={3} />}
      {states && canStore === false && <p className="text-sm text-pencil">{t.deploys.notConfigured}</p>}
      {states &&
        canStore !== false &&
        states.map((state) => <ProviderRow key={state.provider} state={state} onSaved={update} />)}

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
    </section>
  );
}

function ProviderRow({
  state,
  onSaved,
}: {
  state: DeployProviderState;
  onSaved: (next: DeployProviderState) => void;
}) {
  const t = useT();
  const copy = t.deploys.providers[state.provider];
  const [token, setToken] = useState("");
  const [teamId, setTeamId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(state.error && !state.connected ? t.deploys.tokenRefused : null);
  const id = `deploy-${state.provider}`;

  async function connect(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const next = await apiFetch<DeployProviderState>(`/deploys/connections/${state.provider}`, {
        method: "PUT",
        body: JSON.stringify({ token, team_id: hasTeam(state.provider) ? teamId : null }),
      });
      setToken("");
      setTeamId("");
      onSaved({ ...next, error: null });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    setError(null);
    try {
      await apiFetch<void>(`/deploys/connections/${state.provider}`, { method: "DELETE" });
      onSaved({ provider: state.provider, connected: false, account: null, team_id: null, error: null });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 border-t border-rule pt-4">
      <h3 className="font-bold">{copy.name}</h3>
      {state.connected ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">
            {t.deploys.connectedAs} <span className="font-semibold">{state.account ?? copy.name}</span>
          </p>
          <button type="button" onClick={disconnect} disabled={busy} className="btn btn-secondary btn-sm">
            {t.deploys.disconnect}
          </button>
        </div>
      ) : (
        <form onSubmit={connect} className="space-y-3">
          <label className="field" htmlFor={`${id}-token`}>
            {copy.tokenLabel}
            <input
              id={`${id}-token`}
              required
              type="password"
              autoComplete="off"
              spellCheck={false}
              minLength={8}
              maxLength={500}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="input"
            />
            <span className="field-hint">{copy.where}</span>
          </label>
          {hasTeam(state.provider) && (
            <label className="field" htmlFor={`${id}-team`}>
              {copy.teamLabel}
              <input
                id={`${id}-team`}
                maxLength={100}
                spellCheck={false}
                placeholder="team_…"
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="input"
              />
              <span className="field-hint">{copy.teamHint}</span>
            </label>
          )}
          <button type="submit" disabled={busy || token.trim().length < 8} className="btn btn-primary btn-sm">
            {busy ? t.deploys.connecting : t.deploys.connect}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
    </div>
  );
}

function hasTeam(provider: DeployProvider) {
  return provider === "vercel";
}
