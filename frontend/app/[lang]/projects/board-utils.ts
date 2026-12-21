import type { Task, TaskStatus } from "@/lib/types";

/** Les colonnes, dans l'ordre. Leur nom traduit est dans t.projects.columns. */
export const COLUMNS: { status: TaskStatus }[] = [
  { status: "todo" },
  { status: "in_progress" },
  { status: "done" },
];

export function columnOf(tasks: Task[], status: TaskStatus): Task[] {
  return tasks.filter((t) => t.status === status).sort((a, b) => a.position - b.position);
}

/**
 * Même calcul que le backend (reorder) : déplace la tâche dans la colonne `status` à `index`
 * et renumérote. Sert à afficher le résultat tout de suite, avant la réponse de l'API.
 */
export function moveLocally(
  tasks: Task[],
  taskId: string,
  status: TaskStatus,
  index: number,
): Task[] {
  const task = tasks.find((t) => t.id === taskId);
  if (!task) return tasks;
  const target = columnOf(tasks, status).filter((t) => t.id !== taskId);
  target.splice(Math.min(index, target.length), 0, { ...task, status });
  const places = new Map<string, { status: TaskStatus; position: number }>();
  target.forEach((t, position) => places.set(t.id, { status, position }));
  if (task.status !== status) {
    columnOf(tasks, task.status)
      .filter((t) => t.id !== taskId)
      .forEach((t, position) => places.set(t.id, { status: task.status, position }));
  }
  return tasks.map((t) => (places.has(t.id) ? { ...t, ...places.get(t.id)! } : t));
}

/** "https://github.com/reda/site/issues/12" -> "site#12" */
export function issueLabel(url: string): string {
  const match = url.match(/github\.com\/[^/]+\/([^/]+)\/(?:issues|pull)\/(\d+)/);
  return match ? `${match[1]}#${match[2]}` : "GitHub";
}
