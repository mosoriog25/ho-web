"use client";

import Link from "next/link";
import { useState } from "react";
import { MapPin } from "@phosphor-icons/react";
import { Avatars, PriorityChip, TaskStatusChip, formatDue, isTaskOverdue, useTaskStatus } from "./task-ui";
import TaskFormSheet from "./TaskFormSheet";
import { useMe, useRole } from "./useMe";
import { Sheet, btnOutline, btnPrimary, cleanName } from "./ui";
import { REMINDER_OPTIONS, TASK_STATUSES, taskStatusLabel } from "@/lib/tasks";
import { useAdminData } from "@/lib/data/use-admin";
import type { Task } from "@/lib/data/types";

const k = "text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-graphite";

/** Panel de una tarea: datos, vínculos, cambio de estado y edición (solo owner o creador). Lee siempre el dato vivo. */
export default function TaskDetail({ id, onClose }: { id: string | null; onClose: () => void }) {
  const data = useAdminData();
  const t = id ? data.tasks.find((x) => x.id === id) : undefined;
  return (
    <Sheet open={!!t} onClose={onClose} title="Tarea">
      {t && <Body t={t} onClose={onClose} />}
    </Sheet>
  );
}

function Body({ t, onClose }: { t: Task; onClose: () => void }) {
  const { quotes, attentionViews } = useAdminData();
  const me = useMe();
  const role = useRole();
  const setStatus = useTaskStatus();
  const [edit, setEdit] = useState(false);
  const canManage = role === "owner" || (!!me && t.createdBy === me);
  const quote = t.quoteId ? quotes.find((q) => q.id === t.quoteId) : undefined;
  const att = t.attentionId ? attentionViews.find((v) => v.a.id === t.attentionId) : undefined;
  const maps = t.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t.address)}` : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2"><TaskStatusChip status={t.status} />{<PriorityChip priority={t.priority} />}{isTaskOverdue(t) && <span className="rounded-full bg-[#c8372d] px-3 py-1 text-[0.8125rem] font-bold uppercase text-white">Vencida</span>}</div>
      <div>
        <h3 className={`font-display text-2xl font-extrabold leading-tight ${t.status === "cancelada" ? "line-through" : ""}`}>{t.title}</h3>
        <p className="mt-1 text-xl font-semibold text-graphite">{formatDue(t.dueAt)}</p>
        {t.address && <p className="mt-1 flex items-start gap-1.5 text-lg"><MapPin size={20} aria-hidden="true" className="mt-1 shrink-0" />{maps ? <a href={maps} target="_blank" rel="noopener noreferrer" className="underline decoration-orange decoration-2 underline-offset-4">{t.address}</a> : t.address}</p>}
      </div>

      {t.description && <div><p className={k}>Descripción</p><p className="whitespace-pre-line text-lg">{t.description}</p></div>}
      <div><p className={k}>Responsables</p><div className="mt-1"><Avatars ids={t.assignees} max={5} /></div></div>
      {t.dueAt && <div><p className={k}>Recordatorios</p><p className="text-base">{t.reminderOffsets.length ? REMINDER_OPTIONS.filter((o) => t.reminderOffsets.includes(o.value)).map((o) => o.label).join(" · ") : "Ninguno"}</p></div>}

      {(quote || att) && (
        <div className="grid gap-2">
          {quote && <Link href={`/admin/cotizaciones/${quote.id}`} onClick={onClose} className={btnOutline}>Cotización {quote.code} · {cleanName(quote.customer.name)}</Link>}
          {att && <Link href="/admin/agenda" onClick={onClose} className={btnOutline}>Atención del {att.date.split("-").reverse().join("-")} {att.time}</Link>}
        </div>
      )}

      <section aria-label="Cambiar estado" className="flex flex-col gap-2">
        <p className={k}>Estado</p>
        <div className="grid grid-cols-2 gap-2">
          {TASK_STATUSES.map((s) => (
            <button key={s} type="button" aria-pressed={t.status === s} disabled={t.status === s} onClick={() => void setStatus(t, s)} className={`press inline-flex min-h-12 items-center justify-center rounded-lg border-2 px-3 text-base font-bold ${t.status === s ? "border-carbon bg-carbon text-white" : "border-steel bg-white text-carbon hover:border-carbon"}`}>{taskStatusLabel[s]}</button>
          ))}
        </div>
      </section>

      {canManage ? <button type="button" className={btnPrimary + " !min-h-14 !text-base"} onClick={() => setEdit(true)}>Editar tarea</button> : <p className="text-sm text-graphite">Solo quien creó la tarea o un administrador puede editarla. Tú puedes cambiar su estado.</p>}
      <TaskFormSheet open={edit} onClose={() => setEdit(false)} task={t} />
    </div>
  );
}
