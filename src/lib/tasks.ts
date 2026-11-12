// Lógica pura de Tareas y notificaciones (solo Admin). Sin React ni red: se prueba con `npm run qa -- tasks`.
// computeReminders() es el espejo en TypeScript de generate_task_reminders() (supabase/migrations/0008_tasks.sql): el modo demo lo usa
// y las pruebas lo contrastan con los mismos casos que el SQL.
import { isoToWall, parseHHMM } from "./attention-time";
import type { AppNotification, ReminderOffset, Task, TaskPriority, TaskStatus } from "./data/types";

export const TASK_STATUSES: TaskStatus[] = ["pendiente", "en_proceso", "completada", "cancelada"];
export const taskStatusLabel: Record<TaskStatus, string> = { pendiente: "Pendiente", en_proceso: "En proceso", completada: "Completada", cancelada: "Cancelada" };
export const TASK_PRIORITIES: TaskPriority[] = ["baja", "normal", "alta", "urgente"];
export const priorityLabel: Record<TaskPriority, string> = { baja: "Baja", normal: "Normal", alta: "Alta", urgente: "Urgente" };
const priorityRank: Record<TaskPriority, number> = { urgente: 0, alta: 1, normal: 2, baja: 3 };
export const REMINDER_OPTIONS: { value: ReminderOffset; label: string }[] = [
  { value: 1440, label: "24 horas antes" },
  { value: 60, label: "1 hora antes" },
  { value: 0, label: "Al momento" },
];
export const DEFAULT_REMINDERS: ReminderOffset[] = [1440, 60, 0];

/** Abierta = todavía hay algo que hacer (no completada ni cancelada). */
export const isOpen = (t: Pick<Task, "status">) => t.status === "pendiente" || t.status === "en_proceso";

export const isOverdue = (t: Task, nowMs: number) => isOpen(t) && !!t.dueAt && Date.parse(t.dueAt) < nowMs;

/** Orden de trabajo: abiertas primero, con fecha antes que sin fecha, por hora y luego por prioridad. */
export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const oa = isOpen(a) ? 0 : 1, ob = isOpen(b) ? 0 : 1;
    if (oa !== ob) return oa - ob;
    if (!!a.dueAt !== !!b.dueAt) return a.dueAt ? -1 : 1;
    return (a.dueAt ?? "").localeCompare(b.dueAt ?? "") || priorityRank[a.priority] - priorityRank[b.priority] || a.id.localeCompare(b.id);
  });
}

export const mine = (tasks: Task[], me: string | null | undefined) => (me ? tasks.filter((t) => t.assignees.includes(me)) : []);

export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export function matchesTask(t: Task, query: string): boolean {
  const terms = norm(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const hay = norm(`${t.title} ${t.description ?? ""} ${t.address ?? ""}`);
  return terms.every((x) => hay.includes(x));
}

export function groupByStatus(tasks: Task[]): Record<TaskStatus, Task[]> {
  const out: Record<TaskStatus, Task[]> = { pendiente: [], en_proceso: [], completada: [], cancelada: [] };
  for (const t of sortTasks(tasks)) out[t.status].push(t);
  return out;
}

/** Tareas con fecha que caen en un día de Chile (para el calendario). */
export const tasksOnDay = (tasks: Task[], date: string) => tasks.filter((t) => t.dueAt && isoToWall(t.dueAt).date === date);

export function dueWall(t: Task): { date: string; time: string; startMin: number } | null {
  if (!t.dueAt) return null;
  const w = isoToWall(t.dueAt);
  return { ...w, startMin: parseHHMM(w.time) };
}

const LABEL: Record<number, string> = { 0: "Ahora: ", 60: "En 1 hora: ", 1440: "En 24 horas: " };
const TWO_HOURS = 2 * 3600e3;

export type ReminderDue = { userId: string; taskId: string; offset: ReminderOffset; title: string; body: string; dedupeKey: string };

/**
 * Espejo de generate_task_reminders(): qué avisos corresponden ahora. `assignedAt[taskId:userId]` = cuándo se asignó (opcional).
 * Reglas: tarea abierta con hora; llegó el momento (due - offset <= now); el momento no es anterior a `remindersFrom` ni a la asignación;
 * y no han pasado más de 2 h desde la hora de la tarea. El dedupeKey incluye la hora: reprogramar genera avisos nuevos.
 */
export function computeReminders(tasks: (Task & { remindersFrom?: string })[], nowMs: number, assignedAt: Record<string, string> = {}): ReminderDue[] {
  const out: ReminderDue[] = [];
  for (const t of tasks) {
    if (!isOpen(t) || !t.dueAt) continue;
    const due = Date.parse(t.dueAt);
    if (nowMs > due + TWO_HOURS) continue;
    const from = Date.parse(t.remindersFrom ?? t.createdAt);
    for (const userId of t.assignees) {
      const since = Math.max(from, Date.parse(assignedAt[`${t.id}:${userId}`] ?? t.createdAt));
      for (const off of t.reminderOffsets) {
        const at = due - off * 60000;
        if (at > nowMs || at < since) continue;
        const w = isoToWall(t.dueAt);
        out.push({ userId, taskId: t.id, offset: off, title: `${LABEL[off]}${t.title}`, body: `${w.date.split("-").reverse().join("-")} ${w.time}`, dedupeKey: `reminder:${t.id}:${off}:${Math.floor(due / 1000)}` });
      }
    }
  }
  return out;
}

export const unread = (list: AppNotification[]) => list.filter((n) => !n.readAt);
