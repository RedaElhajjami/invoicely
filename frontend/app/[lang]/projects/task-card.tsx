"use client";

import { useState } from "react";

import { useFormat, useT } from "@/lib/i18n/provider";
import type { Task, TaskInput, TaskStatus } from "@/lib/types";

import { COLUMNS, issueLabel } from "./board-utils";
import { TaskForm } from "./task-form";

type Props = {
  task: Task;
  index: number;
  columnSize: number;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onMove: (status: TaskStatus, index: number) => void;
  onSave: (input: TaskInput) => Promise<void>;
  onDelete: () => void;
};

export function TaskCard({
  task,
  index,
  columnSize,
  dragging,
  onDragStart,
  onDragEnd,
  onMove,
  onSave,
  onDelete,
}: Props) {
  const t = useT();
  const f = useFormat();
  const [editing, setEditing] = useState(false);
  const col = COLUMNS.findIndex((c) => c.status === task.status);
  const prev = COLUMNS[col - 1];
  const next = COLUMNS[col + 1];

  if (editing) {
    return (
      <li data-card className="sheet border-ink p-3">
        <TaskForm
          initial={task}
          onSubmit={async (input) => {
            await onSave(input);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li
      data-card
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", task.id);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={`sheet group relative cursor-grab space-y-2 p-3.5 transition-shadow hover:shadow-[0_6px_16px_-8px_rgb(11_50_54/0.35)] active:cursor-grabbing ${
        dragging ? "opacity-40" : ""
      }`}
    >
      <p
        className={`text-sm font-semibold ${task.status === "done" ? "text-pencil line-through" : ""}`}
      >
        {task.title}
      </p>
      {task.description && (
        <p className="line-clamp-3 whitespace-pre-line text-sm text-pencil">{task.description}</p>
      )}
      {task.github_issue_url && (
        <a
          href={task.github_issue_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-full border border-rule px-2 py-0.5 text-xs font-semibold text-ink hover:border-ink"
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3 fill-current">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8" />
          </svg>
          {issueLabel(task.github_issue_url)}
        </a>
      )}

      {task.status === "done" && task.completed_at && (
        <p className="text-xs font-semibold text-paid">
          {t.projects.completedOn(f.date(task.completed_at, "short"))}
        </p>
      )}

      {/* Boutons : déplacer sans la souris (clavier, écran tactile). Sur grand écran, ils
          apparaissent au survol, posés sur le coin de la carte, sans changer sa hauteur. */}
      <div className="-mx-1.5 -mb-1.5 flex items-center gap-0.5 transition-opacity sm:absolute sm:-top-3.5 sm:right-2 sm:m-0 sm:rounded-lg sm:border sm:border-rule sm:bg-sheet sm:p-0.5 sm:opacity-0 sm:shadow-sm sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
        <button
          type="button"
          disabled={!prev}
          onClick={() => prev && onMove(prev.status, Number.MAX_SAFE_INTEGER)}
          aria-label={
            prev ? t.projects.moveTo(t.projects.columns[prev.status]) : t.projects.firstColumn
          }
          className="btn btn-quiet btn-sm px-1.5"
        >
          ←
        </button>
        <button
          type="button"
          disabled={index === 0}
          onClick={() => onMove(task.status, index - 1)}
          aria-label={t.projects.up}
          className="btn btn-quiet btn-sm px-1.5"
        >
          ↑
        </button>
        <button
          type="button"
          disabled={index === columnSize - 1}
          onClick={() => onMove(task.status, index + 1)}
          aria-label={t.projects.down}
          className="btn btn-quiet btn-sm px-1.5"
        >
          ↓
        </button>
        <button
          type="button"
          disabled={!next}
          onClick={() => next && onMove(next.status, Number.MAX_SAFE_INTEGER)}
          aria-label={
            next ? t.projects.moveTo(t.projects.columns[next.status]) : t.projects.lastColumn
          }
          className="btn btn-quiet btn-sm px-1.5"
        >
          →
        </button>
        <span className="ml-auto flex sm:ml-0 sm:border-l sm:border-rule sm:pl-0.5">
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label={t.projects.editTask(task.title)}
            title={t.common.edit}
            className="btn btn-quiet btn-sm px-1.5"
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5 fill-current">
              <path d="M11.8 1.2a1.5 1.5 0 0 1 2.1 0l.9.9a1.5 1.5 0 0 1 0 2.1L5.6 13.4l-3.6.9.9-3.6zM3.9 11.2l-.4 1.3 1.3-.4 7-7-.9-.9z" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={t.projects.deleteTask(task.title)}
            title={t.common.delete}
            className="btn btn-quiet btn-sm px-1.5 hover:text-overdue"
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5 fill-current">
              <path d="M6 1h4a1 1 0 0 1 1 1v1h3v1.5H2V3h3V2a1 1 0 0 1 1-1m-2.5 5h9l-.7 8.1a1 1 0 0 1-1 .9H5.2a1 1 0 0 1-1-.9z" />
            </svg>
          </button>
        </span>
      </div>
    </li>
  );
}
