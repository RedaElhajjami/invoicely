"use client";

import { useState, type FormEvent } from "react";

import type { Client, MonitorInput } from "@/lib/types";

type Props = {
  clients: Client[];
  onSubmit: (input: MonitorInput) => Promise<void>;
};

export function SiteForm({ clients, onSubmit }: Props) {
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
        Nom
        <input
          required
          maxLength={120}
          placeholder="Site vitrine ACME"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="input"
        />
      </label>
      <label className="field">
        Adresse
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
          Client <span className="field-hint">(facultatif)</span>
        </span>
        <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="input">
          <option value="">Aucun</option>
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
        {saving ? "Ajout…" : "Surveiller ce site"}
      </button>
    </form>
  );
}
