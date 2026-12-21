"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useState, type DragEvent } from "react";

import { EmptyState } from "@/components/empty-state";
import { Avatar } from "@/components/avatar";
import { BoardIcon, InvoiceIcon, PlusIcon } from "@/components/icons";
import { isFreelance, useAccountMode } from "@/lib/account-mode";
import { apiFetch } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";
import type { Client, GitHubIssue, Project, Task, TaskInput, TaskStatus } from "@/lib/types";

import { BoardSkeleton } from "./board-skeleton";
import { COLUMNS, columnOf, moveLocally } from "./board-utils";
import { GitHubIssues } from "./github-issues";
import { ProjectNameForm } from "./project-name-form";
import { TaskCard } from "./task-card";
import { TaskForm } from "./task-form";

const LAST_BOARD_KEY = "invoicely:projects:board";

// Un tableau = un client (« c:<id> ») ou un projet perso (« p:<id> »)
type Board = { key: string; kind: "client" | "project"; id: string; name: string };

const boardKey = (kind: Board["kind"], id: string) => `${kind === "client" ? "c" : "p"}:${id}`;

// Couleur de chaque colonne : gris (à faire), surligneur (en cours), vert (fait)
const COLUMN_TONE: Record<TaskStatus, string> = {
  todo: "border-t-pencil/40",
  in_progress: "border-t-highlighter",
  done: "border-t-paid",
};
const COLUMN_DOT: Record<TaskStatus, string> = {
  todo: "bg-pencil/50",
  in_progress: "bg-highlighter",
  done: "bg-paid",
};

export function ProjectsBoard() {
  const t = useT();
  const mode = useAccountMode();
  const freelance = isFreelance(mode);
  const [clients, setClients] = useState<Client[] | null>(null);
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [selected, setSelected] = useState("");
  const [creatingProject, setCreatingProject] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ status: TaskStatus; index: number } | null>(null);

  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));

  // 1. Les clients et les projets perso
  useEffect(() => {
    Promise.all([apiFetch<Client[]>("/clients"), apiFetch<Project[]>("/projects")])
      .then(([clientList, projectList]) => {
        setClients(clientList);
        setProjects(projectList);
      })
      .catch(fail);
  }, []);

  // Les tableaux visibles : les clients (freelances seulement), puis les projets perso
  const boards = useMemo<Board[]>(
    () => [
      ...(freelance ? (clients ?? []) : []).map((c) => ({
        key: boardKey("client", c.id),
        kind: "client" as const,
        id: c.id,
        name: c.name,
      })),
      ...(projects ?? []).map((p) => ({
        key: boardKey("project", p.id),
        kind: "project" as const,
        id: p.id,
        name: p.name,
      })),
    ],
    [clients, projects, freelance],
  );

  // Tableau ouvert : celui choisi, sinon le dernier ouvert, sinon le premier
  const board = useMemo(() => {
    const wanted = selected || (typeof window === "undefined" ? "" : localStorage.getItem(LAST_BOARD_KEY));
    return boards.find((b) => b.key === wanted) ?? boards[0] ?? null;
  }, [boards, selected]);

  // 2. Les tâches du tableau ouvert
  const loadTasks = useCallback(async (target: Board) => {
    setTasks(null);
    try {
      const param = target.kind === "client" ? "client_id" : "project_id";
      setTasks(await apiFetch<Task[]>(`/tasks?${param}=${target.id}`));
      setError(null);
    } catch (e) {
      fail(e);
    }
  }, []);

  const boardRef = board?.key ?? "";
  useEffect(() => {
    if (!board) return;
    window.localStorage.setItem(LAST_BOARD_KEY, board.key);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement des tâches du tableau
    void loadTasks(board);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recharge seulement quand le tableau change
  }, [boardRef, loadTasks]);

  async function createProject(name: string) {
    const project = await apiFetch<Project>("/projects", {
      method: "POST",
      body: JSON.stringify({ name }),
    });
    setProjects((list) => [...(list ?? []), project]);
    setSelected(boardKey("project", project.id));
    setCreatingProject(false);
  }

  async function renameProject(id: string, name: string) {
    const project = await apiFetch<Project>(`/projects/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    });
    setProjects((list) => (list ?? []).map((p) => (p.id === id ? project : p)));
    setRenaming(false);
  }

  async function deleteProject(target: Board) {
    if (!window.confirm(t.projects.confirmDeleteProject(target.name))) return;
    try {
      await apiFetch<void>(`/projects/${target.id}`, { method: "DELETE" });
      setProjects((list) => (list ?? []).filter((p) => p.id !== target.id));
      setSelected("");
    } catch (e) {
      fail(e);
    }
  }

  const linked = useMemo(
    () => new Set((tasks ?? []).map((t) => t.github_issue_url).filter((u): u is string => !!u)),
    [tasks],
  );

  async function create(input: TaskInput, status: TaskStatus = "todo") {
    const task = await apiFetch<Task>("/tasks", {
      method: "POST",
      body: JSON.stringify({
        ...input,
        [board?.kind === "client" ? "client_id" : "project_id"]: board?.id,
        status,
      }),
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
    if (!window.confirm(t.projects.confirmDelete(task.title))) return;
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

  if (clients === null || projects === null) {
    return error ? (
      <p role="alert" className="error-text">
        {error}
      </p>
    ) : (
      <BoardSkeleton />
    );
  }

  if (board === null) {
    return (
      <EmptyState
        Icon={BoardIcon}
        title={t.projects.emptyTitle}
        action={
          <div className="flex flex-col items-center gap-3">
            <ProjectNameForm onSubmit={createProject} />
            {freelance && (
              <Link href="/clients" className="text-sm font-semibold text-ink hover:underline">
                {t.projects.addFirstClient}
              </Link>
            )}
          </div>
        }
      >
        {freelance ? t.projects.emptyTextFreelance : t.projects.emptyText}
      </EmptyState>
    );
  }

  const done = tasks ? columnOf(tasks, "done") : [];
  const percent = tasks?.length ? Math.round((done.length / tasks.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Un onglet par client et par projet perso */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="tablist"
          aria-label={t.projects.boardsLabel}
          className="-mx-1 flex max-w-full gap-2 overflow-x-auto px-1 pb-1"
        >
          {boards.map((b) => {
            const active = b.key === board.key;
            return (
              <button
                key={b.key}
                type="button"
                role="tab"
                aria-selected={active}
                title={b.kind === "project" ? t.projects.personal : undefined}
                onClick={() => {
                  setSelected(b.key);
                  setRenaming(false);
                }}
                className={`flex shrink-0 items-center gap-2 border py-1 pr-4 pl-1 text-sm font-semibold transition-colors ${
                  b.kind === "client" ? "rounded-full" : "rounded-lg"
                } ${
                  active
                    ? "border-night bg-night text-white"
                    : "border-rule bg-sheet text-pencil hover:border-pencil hover:text-graphite"
                }`}
              >
                {b.kind === "client" ? (
                  <Avatar name={b.name} size="sm" />
                ) : (
                  <span
                    aria-hidden="true"
                    className={`grid size-7 place-items-center rounded-md ${active ? "bg-white/10" : "bg-paper"}`}
                  >
                    <BoardIcon size={14} />
                  </span>
                )}
                {b.name}
              </button>
            );
          })}
        </div>
        {creatingProject ? (
          <ProjectNameForm onSubmit={createProject} onCancel={() => setCreatingProject(false)} />
        ) : (
          <button
            type="button"
            onClick={() => setCreatingProject(true)}
            className="btn btn-quiet btn-sm mb-1"
          >
            <PlusIcon size={14} />
            {t.projects.newProject}
          </button>
        )}
      </div>

      {board.kind === "project" && (
        <div className="-mt-3 flex flex-wrap items-center gap-2">
          {renaming ? (
            <ProjectNameForm
              initial={board.name}
              onSubmit={(name) => renameProject(board.id, name)}
              onCancel={() => setRenaming(false)}
            />
          ) : (
            <>
              <button type="button" onClick={() => setRenaming(true)} className="btn btn-quiet btn-sm">
                {t.projects.renameProject}
              </button>
              <button
                type="button"
                onClick={() => void deleteProject(board)}
                className="btn btn-quiet btn-sm hover:!text-overdue"
              >
                {t.projects.deleteProject}
              </button>
            </>
          )}
        </div>
      )}

      {/* Avancement du projet, et facturer ce qui est fini */}
      {tasks && tasks.length > 0 && (
        <div className="sheet flex flex-wrap items-center gap-x-8 gap-y-4 px-5 py-4">
          <div className="min-w-56 flex-1">
            <div className="flex items-baseline justify-between gap-4">
              <p className="display text-2xl font-bold">{t.projects.percentDone(percent)}</p>
              <p className="text-sm text-pencil">{t.projects.progress(done.length, tasks.length)}</p>
            </div>
            <div
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t.projects.percentDone(percent)}
              className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-paper"
            >
              <span className="bg-paid transition-[width] duration-500" style={{ width: `${percent}%` }} />
              <span
                className="bg-highlighter transition-[width] duration-500"
                style={{ width: `${(columnOf(tasks, "in_progress").length / tasks.length) * 100}%` }}
              />
            </div>
          </div>
          {done.length > 0 && board.kind === "client" && freelance && (
            <Link
              href={`/invoices/new?client=${board.id}&tasks=${done.map((task) => task.id).join(",")}`}
              title={t.projects.invoiceDoneHint}
              className="btn btn-primary"
            >
              <InvoiceIcon size={16} />
              {t.projects.invoiceDone(done.length)}
            </Link>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}

      <GitHubIssues linked={linked} onImport={importIssue} />

      <div>
        {tasks === null ? (
          <BoardSkeleton columnsOnly />
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:grid-cols-3">
            {COLUMNS.map(({ status }) => {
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
                  className={`min-h-48 rounded-2xl border border-t-4 p-3 transition-colors ${COLUMN_TONE[status]} ${
                    over ? "border-ink bg-ink-wash/60" : "border-rule bg-sheet/60"
                  }`}
                >
                  <h2
                    id={`col-${status}`}
                    className="mb-3 flex items-center justify-between px-1 text-sm font-bold"
                  >
                    <span className="flex items-center gap-2">
                      <span aria-hidden="true" className={`size-2.5 rounded-full ${COLUMN_DOT[status]}`} />
                      {t.projects.columns[status]}
                    </span>
                    <span className="figures rounded-full bg-paper px-2 text-xs font-semibold text-pencil">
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
                      {t.projects.dropHere}
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
}

function DropLine() {
  return <li aria-hidden="true" className="h-0.5 rounded-full bg-ink" />;
}
