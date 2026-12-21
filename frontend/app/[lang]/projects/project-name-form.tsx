"use client";

import { useState, type FormEvent } from "react";

import { useT } from "@/lib/i18n/provider";

/** Petit formulaire en ligne : nom d'un nouveau projet perso, ou nouveau nom. */
export function ProjectNameForm({
  initial = "",
  onSubmit,
  onCancel,
}: {
  initial?: string;
  onSubmit: (name: string) => Promise<void>;
  onCancel?: () => void;
}) {
  const t = useT();
  const [name, setName] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit(name.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor="project-name">
        {t.projects.projectName}
      </label>
      <input
        id="project-name"
        required
        maxLength={80}
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && onCancel?.()}
        placeholder={t.projects.projectPlaceholder}
        className="input w-60 !min-h-9 !py-1.5"
      />
      <button type="submit" disabled={saving || !name.trim()} className="btn btn-primary btn-sm">
        {saving ? t.projects.creating : initial ? t.common.save : t.projects.createProject}
      </button>
      {onCancel && (
        <button type="button" onClick={onCancel} className="btn btn-quiet btn-sm">
          {t.common.cancel}
        </button>
      )}
      {error && (
        <p role="alert" className="error-text w-full">
          {error}
        </p>
      )}
    </form>
  );
}
