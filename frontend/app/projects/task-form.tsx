"use client";

import { useState, type FormEvent } from "react";

import type { Task, TaskInput } from "@/lib/types";

type Props = {
  initial?: Task;
  onSubmit: (input: TaskInput) => Promise<void>;
  onCancel?: () => void;
};

/** Création (titre seul) ou modification complète d'une tâche. */
export function TaskForm({ initial, onSubmit, onCancel }: Props) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [link, setLink] = useState(initial?.github_issue_url ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim() || null,
        github_issue_url: link.trim() || null,
      });
      if (!initial) {
        setTitle("");
        setDescription("");
        setLink("");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3">
      <label className="field">
        <span className={initial ? "" : "sr-only"}>Titre</span>
        <input
          required
          maxLength={200}
          placeholder="Nouvelle tâche"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="input"
        />
      </label>
      {initial && (
        <>
          <label className="field">
            <span>
              Description <span className="field-hint">(facultatif)</span>
            </span>
            <textarea
              rows={3}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input"
            />
          </label>
          <label className="field">
            <span>
              Issue GitHub <span className="field-hint">(facultatif)</span>
            </span>
            <input
              type="url"
              placeholder="https://github.com/moi/projet/issues/12"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              className="input"
            />
          </label>
        </>
      )}

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
          {saving ? "Enregistrement…" : initial ? "Enregistrer" : "Ajouter"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn btn-quiet btn-sm">
            Annuler
          </button>
        )}
      </div>
    </form>
  );
}
