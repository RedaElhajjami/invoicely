"use client";

import { useState, type FormEvent } from "react";

import { useT } from "@/lib/i18n/provider";
import type { Client, MonitorInput } from "@/lib/types";

type Props = {
  clients: Client[];
  onSubmit: (input: MonitorInput) => Promise<void>;
};

export function SiteForm({ clients, onSubmit }: Props) {
  const t = useT();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("https://");
  const [clientId, setClientId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit({ name: name.trim(), url: url.trim(), client_id: clientId || null });
      setName("");
      setUrl("https://");
      setClientId("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <label className="field">
        {t.common.name}
        <input
          required
          maxLength={120}
          placeholder={t.sites.namePlaceholder}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="input"
        />
      </label>
      <label className="field">
        {t.common.address}
        <input
          required
          type="url"
          maxLength={500}
          pattern="https?://.+"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="input"
        />
      </label>
      <label className="field">
        <span>
          {t.common.client} <span className="field-hint">{t.common.optional}</span>
        </span>
        <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="input">
          <option value="">{t.common.none}</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}

      <button type="submit" disabled={saving} className="btn btn-primary">
        {saving ? t.sites.adding : t.sites.watch}
      </button>
    </form>
  );
}
