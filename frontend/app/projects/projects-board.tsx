"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useState, type DragEvent } from "react";

import { apiFetch } from "@/lib/api";
import type { Client, GitHubIssue, Task, TaskInput, TaskStatus } from "@/lib/types";

import { BoardSkeleton } from "./board-skeleton";
import { COLUMNS, columnOf, moveLocally } from "./board-utils";
import { GitHubIssues } from "./github-issues";
import { TaskCard } from "./task-card";
import { TaskForm } from "./task-form";

const LAST_CLIENT_KEY = "invoicely:projects:client";

export function ProjectsBoard() {
  const [clients, setClients] = useState<Client[] | null>(null);
  const [clientId, setClientId] = useState("");
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ status: TaskStatus; index: number } | null>(null);

  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));

  // 1. Les clients, puis le dernier client ouvert (ou le premier)
  useEffect(() => {
    apiFetch<Client[]>("/clients")
      .then((list) => {
        setClients(list);
        const saved = window.localStorage.getItem(LAST_CLIENT_KEY);
        setClientId(list.some((c) => c.id === saved) ? saved! : (list[0]?.id ?? ""));
      })
      .catch(fail);
  }, []);

  // 2. Les tâches du client choisi
  const loadTasks = useCallback(async (id: string) => {
    setTasks(null);
    try {
      setTasks(await apiFetch<Task[]>(`/tasks?client_id=${id}`));
      setError(null);
    } catch (e) {
      fail(e);
    }
  }, []);

  useEffect(() => {
    if (!clientId) return;
    window.localStorage.setItem(LAST_CLIENT_KEY, clientId);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement des tâches du client
    void loadTasks(clientId);
  }, [clientId, loadTasks]);

  const linked = useMemo(
    () => new Set((tasks ?? []).map((t) => t.github_issue_url).filter((u): u is string => !!u)),
    [tasks],
  );

  async function create(input: TaskInput, status: TaskStatus = "todo") {
    const task = await apiFetch<Task>("/tasks", {
      method: "POST",
      body: JSON.stringify({ ...input, client_id: clientId, status }),
    });
    setTasks((list) => [...(list ?? []), task]);
  }

  async function save(id: string, input: TaskInput) {
    const task = await apiFetch<Task>(`/tasks/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    setTasks((list) => (list ?? []).map((t) => (t.id === id ? task : t)));
  }

  async function move(id: string, status: TaskStatus, index: number) {
    const before = tasks ?? [];
    setTasks(moveLocally(before, id, status, index)); // affichage immédiat
    try {
      setTasks(
        await apiFetch<Task[]>(`/tasks/${id}/move`, {
          method: "POST",
          body: JSON.stringify({ status, index }),
        }),
      );
    } catch (e) {
      setTasks(before); // annule si l'API refuse
      fail(e);
    }
  }

  async function remove(task: Task) {
    if (!window.confirm(`Supprimer la tâche « ${task.title} » ?`)) return;
    try {
      await apiFetch<void>(`/tasks/${task.id}`, { method: "DELETE" });
      setTasks((list) => (list ?? []).filter((t) => t.id !== task.id));
    } catch (e) {
      fail(e);
    }
  }

  function importIssue(issue: GitHubIssue) {
    return create({ title: issue.title, description: null, github_issue_url: issue.html_url });
  }

  // ---------- Glisser-déposer (HTML5, sans librairie) ----------

  function dropIndex(event: DragEvent<HTMLElement>, status: TaskStatus): number {
    // Place calculée d'après la position de la souris par rapport aux cartes de la colonne
    const cards = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[data-card]"));
    const index = cards.findIndex((card) => {
      const box = card.getBoundingClientRect();
      return event.clientY < box.top + box.height / 2;
    });
    const size = columnOf(tasks ?? [], status).length;
    return index === -1 ? size : index;
  }

  function onDrop(event: DragEvent<HTMLElement>, status: TaskStatus) {
    event.preventDefault();
    const id = event.dataTransfer.getData("text/plain") || draggingId;
    const target = dropTarget;
    setDropTarget(null);
    setDraggingId(null);
    if (!id || !target) return;
    // L'index compte la carte déplacée si elle est déjà dans la colonne, au-dessus de la cible
    const column = columnOf(tasks ?? [], status);
    const from = column.findIndex((t) => t.id === id);
    const index = from !== -1 && from < target.index ? target.index - 1 : target.index;
    if (from !== -1 && from === index) return; // lâchée à sa place : rien à faire
    void move(id, status, index);
  }

  // ---------- Affichage ----------

  if (clients === null) {
    return error ? (
      <p role="alert" className="error-text">
        {error}
      </p>
    ) : (
      <BoardSkeleton />
    );
  }

  if (clients.length === 0) {
    return (
      <div className="sheet border-dashed p-10 text-center">
        <p className="font-semibold">Aucun client pour l&apos;instant</p>
        <p className="mt-1 text-pencil">
          Un tableau de projet appartient à un client.{" "}
          <Link href="/clients" className="font-semibold text-ink hover:underline">
            Ajoutez votre premier client
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <label className="field w-full max-w-xs">
          Client
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="input">
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {tasks && (
          <p className="pb-2 text-sm text-pencil">
            {columnOf(tasks, "done").length} sur {tasks.length} tâche
            {tasks.length > 1 ? "s" : ""} terminée{columnOf(tasks, "done").length > 1 ? "s" : ""}
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_18rem]">
        {tasks === null ? (
          <BoardSkeleton columnsOnly />
        ) : (
          <div className="grid items-start gap-4 md:grid-cols-3">
            {COLUMNS.map(({ status, label }) => {
              const column = columnOf(tasks, status);
              const over = dropTarget?.status === status;
              return (
                <section
                  key={status}
                  aria-labelledby={`col-${status}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    const index = dropIndex(e, status);
                    if (dropTarget?.status !== status || dropTarget.index !== index) {
                      setDropTarget({ status, index });
                    }
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                      setDropTarget(null);
                  }}
                  onDrop={(e) => onDrop(e, status)}
                  className={`min-h-48 rounded border p-3 transition-colors ${
                    over ? "border-ink bg-ink-wash/60" : "border-rule bg-paper"
                  }`}
                >
                  <h2
                    id={`col-${status}`}
                    className="mb-3 flex items-center justify-between px-1 text-sm font-bold"
                  >
                    {label}
                    <span className="figures rounded-full bg-sheet px-2 text-xs font-semibold text-pencil">
                      {column.length}
                    </span>
                  </h2>

                  <ul className="space-y-2">
                    {column.map((task, index) => (
                      <Fragment key={task.id}>
                        {over && dropTarget.index === index && <DropLine />}
                        <TaskCard
                          task={task}
                          index={index}
                          columnSize={column.length}
                          dragging={draggingId === task.id}
                          onDragStart={() => setDraggingId(task.id)}
                          onDragEnd={() => {
                            setDraggingId(null);
                            setDropTarget(null);
                          }}
                          onMove={(s, i) => void move(task.id, s, i)}
                          onSave={(input) => save(task.id, input)}
                          onDelete={() => void remove(task)}
                        />
                      </Fragment>
                    ))}
                    {over && dropTarget.index >= column.length && <DropLine />}
                  </ul>

                  {status === "todo" && (
                    <div className="mt-3">
                      <TaskForm onSubmit={(input) => create(input)} />
                    </div>
                  )}
                  {column.length === 0 && status !== "todo" && (
                    <p className="px-1 py-6 text-center text-sm text-pencil">
                      Glissez une tâche ici
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        )}

        <GitHubIssues linked={linked} onImport={importIssue} />
      </div>
    </div>
  );
}

function DropLine() {
  return <li aria-hidden="true" className="h-0.5 rounded-full bg-ink" />;
}
