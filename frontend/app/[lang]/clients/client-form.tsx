"use client";

import { useState, type FormEvent } from "react";

import { useT } from "@/lib/i18n/provider";
import type { Client, ClientInput } from "@/lib/types";

type Props = {
  initial?: Client;
  onSubmit: (input: ClientInput) => Promise<void>;
  onCancel?: () => void;
  /** "stacked" : une colonne (panneau latéral) ; "inline" : deux colonnes (édition dans la liste) */
  layout?: "stacked" | "inline";
};

export function ClientForm({ initial, onSubmit, onCancel, layout = "stacked" }: Props) {
  const t = useT();
  const [name, setName] = useState(initial?.name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [company, setCompany] = useState(initial?.company ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        name: name.trim(),
        email: email.trim(),
        company: company.trim() || null,
        address: address.trim() || null,
      });
      if (!initial) {
        setName("");
        setEmail("");
        setCompany("");
        setAddress("");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  const grid = layout === "inline" ? "grid gap-4 sm:grid-cols-2" : "grid gap-4";
  const full = layout === "inline" ? "sm:col-span-2" : "";

  return (
    <form onSubmit={handleSubmit} className={grid}>
      <label className="field">
        {t.common.name}
        <input required value={name} onChange={(e) => setName(e.target.value)} className="input" />
      </label>
      <label className="field">
        {t.common.email}
        <input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="input"
        />
      </label>
      <label className="field">
        <span>
          {t.common.company} <span className="field-hint">{t.common.optional}</span>
        </span>
        <input value={company} onChange={(e) => setCompany(e.target.value)} className="input" />
      </label>
      <label className="field">
        <span>
          {t.common.address} <span className="field-hint">{t.common.optional}</span>
        </span>
        <input value={address} onChange={(e) => setAddress(e.target.value)} className="input" />
      </label>

      {error && (
        <p role="alert" className={`error-text ${full}`}>
          {error}
        </p>
      )}

      <div className={`flex gap-2 ${full}`}>
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? t.common.saving : initial ? t.common.save : t.clients.addClient}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn btn-quiet">
            {t.common.cancel}
          </button>
        )}
      </div>
    </form>
  );
}
