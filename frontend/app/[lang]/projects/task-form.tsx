"use client";

import { useState, type FormEvent } from "react";

import { useT } from "@/lib/i18n/provider";
import type { Task, TaskInput } from "@/lib/types";

type Props = {
  initial?: Task;
  onSubmit: (input: TaskInput) => Promise<void>;
  onCancel?: () => void;
};

/** Création (titre seul) ou modification complète d'une tâche. */
export function TaskForm({ initial, onSubmit, onCancel }: Props) {
  const t = useT();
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
        <span className={initial ? "" : "sr-only"}>{t.projects.taskTitle}</span>
        <input
          required
          maxLength={200}
          placeholder={t.projects.newTask}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="input"
        />
      </label>
      {initial && (
        <>
          <label className="field">
            <span>
              {t.invoiceForm.description} <span className="field-hint">{t.common.optional}</span>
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
              {t.projects.issue} <span className="field-hint">{t.common.optional}</span>
            </span>
            <input
              type="url"
              placeholder={t.projects.issuePlaceholder}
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
          {saving ? t.common.saving : initial ? t.common.save : t.common.add}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn btn-quiet btn-sm">
            {t.common.cancel}
          </button>
        )}
      </div>
    </form>
  );
}
