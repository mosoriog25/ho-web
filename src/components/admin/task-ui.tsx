"use client";

import { useRef } from "react";
import { CheckCircle, CircleDashed, Clock, Flag, MapPin, Prohibit, SpinnerGap } from "@phosphor-icons/react";
import { useAdmin } from "./AdminProvider";
import { cleanName } from "./ui";
import { isoToWall } from "@/lib/attention-time";
import { formatDayShort } from "@/lib/chile-time";
import { HoApiError, type Task, type TaskPriority, type TaskStatus } from "@/lib/data/types";
import { adminApi, useAdminData } from "@/lib/data/use-admin";
import { TASK_STATUSES, isOverdue, priorityLabel, taskStatusLabel } from "@/lib/tasks";

/** "vie 13 nov, 10:00" (hora de Chile). */
export function formatDue(iso?: string): string {
  if (!iso) return "Sin fecha";
  const w = isoToWall(iso);
  const f = formatDayShort(w.date);
  return `${f.weekday} ${f.day} ${f.month}, ${w.time}`;
}
const nowMs = () => new Date().getTime();
export const isTaskOverdue = (t: Task) => isOverdue(t, nowMs());

// Estado y prioridad: siempre TEXTO + ICONO + forma, no solo color. Las tareas usan trazo punteado y grises para no confundirse con las atenciones.
const statusIcon = { pendiente: CircleDashed, en_proceso: SpinnerGap, completada: CheckCircle, cancelada: Prohibit } as const;
const statusStyle: Record<TaskStatus, string> = {
  pendiente: "border-dashed border-carbon bg-white text-carbon",
  en_proceso: "border-solid border-carbon bg-carbon text-white",
  completada: "border-solid border-mist bg-mist/60 text-graphite",
  cancelada: "border-dashed border-[#c8372d] bg-white text-[#a3261d]",
};
export function TaskStatusChip({ status, small }: { status: TaskStatus; small?: boolean }) {
  const Icon = statusIcon[status];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border-2 font-bold uppercase tracking-[0.05em] ${small ? "px-2 py-px text-[0.75rem]" : "px-3 py-1 text-[0.8125rem]"} ${statusStyle[status]}`}>
      <Icon size={small ? 12 : 16} weight="bold" aria-hidden="true" /> {taskStatusLabel[status]}
    </span>
  );
}

const prioStyle: Record<TaskPriority, string> = {
  baja: "border-mist bg-white text-graphite",
  normal: "border-mist bg-white text-carbon",
  alta: "border-orange bg-white text-carbon",
  urgente: "border-orange bg-orange text-carbon",
};
export function PriorityChip({ priority, small }: { priority: TaskPriority; small?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border-2 font-bold ${small ? "px-2 py-px text-[0.75rem]" : "px-3 py-1 text-[0.8125rem]"} ${prioStyle[priority]}`}>
      <Flag size={small ? 12 : 14} weight={priority === "urgente" || priority === "alta" ? "fill" : "bold"} aria-hidden="true" /> {priorityLabel[priority]}
    </span>
  );
}

export function Avatars({ ids, max = 3 }: { ids: string[]; max?: number }) {
  const { team } = useAdminData();
  if (!ids.length) return <span className="text-sm text-graphite">Sin responsable</span>;
  const names = ids.map((id) => team.find((m) => m.id === id)?.name ?? "—");
  return (
    <span className="inline-flex items-center gap-1.5" title={names.join(", ")}>
      <span className="flex -space-x-1.5" aria-hidden="true">
        {names.slice(0, max).map((n, i) => <span key={i} className="grid size-6 place-items-center rounded-full border-2 border-white bg-carbon text-[0.6875rem] font-extrabold text-white">{n.charAt(0).toUpperCase()}</span>)}
      </span>
      <span className="text-[0.8125rem] font-bold text-graphite">{names.length > 1 ? `${names[0].split(" ")[0]} +${names.length - 1}` : names[0].split(" ")[0]}</span>
    </span>
  );
}

/** Cambio rápido de estado con aviso y manejo de errores (lo comparten tarjeta, detalle y tablero). */
export function useTaskStatus() {
  const { toast } = useAdmin();
  const busy = useRef(false);
  return async (t: Task, to: TaskStatus) => {
    if (busy.current || t.status === to) return;
    busy.current = true;
    const prev = t.status;
    try {
      await adminApi.setTaskStatus(t.id, to, t.updatedAt);
    } catch (e) {
      toast(e instanceof HoApiError ? e.message : "No se pudo guardar. Revisa tu conexión e intenta de nuevo.");
      return;
    } finally {
      busy.current = false;
    }
    toast(`Tarea ${taskStatusLabel[to].toLowerCase()}`, [{ label: "Deshacer", onClick: () => void adminApi.setTaskStatus(t.id, prev).catch(() => toast("No se pudo deshacer.")) }]);
  };
}

/** Tarjeta de tarea (lista, tablero, "Mis tareas"). Toda la parte superior abre el detalle; abajo, cambio rápido de estado. */
export function TaskCard({ t, onOpen, compactActions }: { t: Task; onOpen: (id: string) => void; compactActions?: boolean }) {
  const { quotes } = useAdminData();
  const setStatus = useTaskStatus();
  const overdue = isTaskOverdue(t);
  const quote = t.quoteId ? quotes.find((q) => q.id === t.quoteId) : undefined;
  const closed = t.status === "completada" || t.status === "cancelada";
  return (
    <div className={`overflow-hidden rounded-2xl border-[1.5px] border-dashed bg-white ${overdue ? "border-[#c8372d]" : "border-steel/50"} ${closed ? "opacity-80" : ""}`}>
      <button type="button" onClick={() => onOpen(t.id)} className="press block w-full px-4 py-3 text-left hover:bg-warm">
        <span className="flex flex-wrap items-center gap-2"><TaskStatusChip status={t.status} small />{t.priority !== "normal" && <PriorityChip priority={t.priority} small />}{overdue && <span className="inline-flex items-center gap-1 rounded-full bg-[#c8372d] px-2 py-px text-[0.6875rem] font-bold uppercase text-white"><Clock size={12} weight="bold" aria-hidden="true" /> Vencida</span>}</span>
        <span className={`mt-2 block text-[1.0625rem] font-extrabold leading-tight ${t.status === "cancelada" ? "line-through" : ""}`}>{t.title}</span>
        <span className="mt-1 block text-[0.9375rem] font-semibold text-graphite">{formatDue(t.dueAt)}</span>
        {t.address && <span className="mt-0.5 flex items-center gap-1 text-sm text-graphite"><MapPin size={14} aria-hidden="true" /><span className="truncate">{t.address}</span></span>}
        {quote && <span className="mt-0.5 block truncate text-sm text-graphite">Cotización {quote.code} · {cleanName(quote.customer.name)}</span>}
        <span className="mt-2 block"><Avatars ids={t.assignees} /></span>
      </button>
      {!compactActions && (
        <div className="flex items-center gap-2 border-t border-mist px-3 py-2">
          <label className="sr-only" htmlFor={`st-${t.id}`}>Estado de la tarea</label>
          <select id={`st-${t.id}`} value={t.status} onChange={(e) => void setStatus(t, e.target.value as TaskStatus)} className="min-h-12 flex-1 rounded-lg border-2 border-steel bg-white px-3 text-base font-bold text-carbon">
            {TASK_STATUSES.map((s) => <option key={s} value={s}>{taskStatusLabel[s]}</option>)}
          </select>
          {!closed && <button type="button" onClick={() => void setStatus(t, "completada")} className="press inline-flex min-h-12 items-center gap-1.5 rounded-lg border-2 border-carbon px-3 text-base font-bold hover:bg-carbon hover:text-white"><CheckCircle size={20} weight="bold" aria-hidden="true" /> Completar</button>}
        </div>
      )}
    </div>
  );
}
