"use client";

import { useRef, useState } from "react";
import { useAdmin } from "./AdminProvider";
import { Field, Sheet, btnGhost, btnPrimary, cleanName, fieldCls } from "./ui";
import { isoToWall, wallToIso } from "@/lib/attention-time";
import { nowInZone } from "@/lib/chile-time";
import { HoApiError, type ReminderOffset, type Task, type TaskPriority } from "@/lib/data/types";
import { adminApi, useAdminData } from "@/lib/data/use-admin";
import { DEFAULT_REMINDERS, REMINDER_OPTIONS, TASK_PRIORITIES, priorityLabel } from "@/lib/tasks";
import { useMe } from "./useMe";

export type TaskPreset = { quoteId?: string; attentionId?: string; title?: string; address?: string; dueAt?: string };

/** Crear o editar una tarea. Nunca cierra ni avisa "listo" hasta que el servidor confirmó el guardado. */
export default function TaskFormSheet({ open, onClose, task, preset }: { open: boolean; onClose: () => void; task?: Task; preset?: TaskPreset }) {
  return (
    <Sheet open={open} onClose={onClose} title={task ? "Editar tarea" : "Nueva tarea"}>
      <TaskForm onClose={onClose} task={task} preset={preset} />
    </Sheet>
  );
}

function TaskForm({ onClose, task, preset }: { onClose: () => void; task?: Task; preset?: TaskPreset }) {
  const { team, quotes, attentionViews } = useAdminData();
  const { toast } = useAdmin();
  const me = useMe();
  const start = task?.dueAt ?? preset?.dueAt;
  const init = start ? isoToWall(start) : { date: "", time: "09:00" };
  const [title, setTitle] = useState(task?.title ?? preset?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [assignees, setAssignees] = useState<string[]>(task ? task.assignees : me ? [me] : []);
  const [date, setDate] = useState(init.date);
  const [time, setTime] = useState(init.time);
  const [address, setAddress] = useState(task?.address ?? preset?.address ?? "");
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? "normal");
  const [offsets, setOffsets] = useState<ReminderOffset[]>(task?.reminderOffsets ?? DEFAULT_REMINDERS);
  const [quoteId, setQuoteId] = useState(task?.quoteId ?? preset?.quoteId ?? "");
  const [attentionId, setAttentionId] = useState(task?.attentionId ?? preset?.attentionId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const today = nowInZone("America/Santiago").date;
  const dueAt = date ? wallToIso(date, time || "09:00") : null;
  const past = !!dueAt && dueAt < new Date().toISOString();
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const save = async () => {
    if (busy.current) return;
    if (title.trim().length < 3) return setError("Escribe un título de al menos 3 letras.");
    busy.current = true;
    setSaving(true);
    setError(null);
    const body = { title, description, dueAt, address, priority, reminderOffsets: dueAt ? offsets : [], quoteId: quoteId || null, attentionId: attentionId || null, assignees };
    try {
      if (task) await adminApi.updateTask(task.id, body, task.updatedAt);
      else await adminApi.createTask(body);
    } catch (e) {
      setError(e instanceof HoApiError ? e.message : "No se pudo guardar. Revisa tu conexión e intenta de nuevo.");
      return;
    } finally {
      busy.current = false;
      setSaving(false);
    }
    toast(task ? "Tarea actualizada" : "Tarea creada");
    onClose();
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
      <Field id="task-title" label="Título">
        <input id="task-title" value={title} maxLength={140} onChange={(e) => setTitle(e.target.value)} className={fieldCls} placeholder="Ej.: Retirar repuesto en el proveedor" />
      </Field>
      <Field id="task-desc" label="Descripción" optional>
        <textarea id="task-desc" value={description} maxLength={4000} rows={3} onChange={(e) => setDescription(e.target.value)} className={`${fieldCls} min-h-24 py-3`} />
      </Field>

      <fieldset>
        <legend className="text-base font-bold">Responsables</legend>
        {team.length === 0 ? <p className="mt-1 text-base text-graphite">Solo tú.</p> : (
          <div className="mt-2 flex flex-wrap gap-2">
            {team.map((m) => {
              const on = assignees.includes(m.id);
              return <button key={m.id} type="button" aria-pressed={on} onClick={() => setAssignees(toggle(assignees, m.id))} className={`press min-h-12 rounded-full border-2 px-4 text-base font-bold ${on ? "border-carbon bg-carbon text-white" : "border-steel bg-white text-carbon"}`}>{m.name}</button>;
            })}
          </div>
        )}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <Field id="task-date" label="Fecha" optional><input id="task-date" type="date" value={date} min={task ? undefined : today} onChange={(e) => setDate(e.target.value)} className={fieldCls} /></Field>
        <Field id="task-time" label="Hora"><input id="task-time" type="time" value={time} step={300} disabled={!date} onChange={(e) => setTime(e.target.value)} className={`${fieldCls} disabled:opacity-50`} /></Field>
      </div>
      {past && <p role="note" className="-mt-2 text-base font-semibold text-graphite">Ojo: esa fecha y hora ya pasaron.</p>}

      <Field id="task-addr" label="Dirección" optional><input id="task-addr" value={address} maxLength={300} onChange={(e) => setAddress(e.target.value)} className={fieldCls} /></Field>

      <fieldset>
        <legend className="text-base font-bold">Prioridad</legend>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {TASK_PRIORITIES.map((p) => <button key={p} type="button" aria-pressed={priority === p} onClick={() => setPriority(p)} className={`press min-h-12 rounded-lg border-2 text-[0.9375rem] font-bold ${priority === p ? "border-carbon bg-carbon text-white" : "border-steel bg-white text-carbon"}`}>{priorityLabel[p]}</button>)}
        </div>
      </fieldset>

      <fieldset disabled={!date}>
        <legend className="text-base font-bold">Recordatorios</legend>
        <p className="text-sm text-graphite">{date ? "Se avisa a los responsables." : "Elige una fecha para activar los recordatorios."}</p>
        <div className="mt-2 flex flex-col gap-1.5">
          {REMINDER_OPTIONS.map((o) => (
            <label key={o.value} className="flex min-h-12 items-center gap-3 rounded-lg border-2 border-mist bg-white px-3 text-base font-semibold has-[:checked]:border-carbon has-[:disabled]:opacity-50">
              <input type="checkbox" checked={!!date && offsets.includes(o.value)} onChange={() => setOffsets(toggle(offsets, o.value))} className="size-5 accent-carbon" /> {o.label}
            </label>
          ))}
        </div>
      </fieldset>

      <details className="rounded-lg border-2 border-mist bg-white px-3 py-2" open={!!(quoteId || attentionId)}>
        <summary className="min-h-10 cursor-pointer text-base font-bold leading-10">Vincular a una cotización o atención</summary>
        <div className="flex flex-col gap-3 pb-2">
          <Field id="task-quote" label="Cotización">
            <select id="task-quote" value={quoteId} onChange={(e) => setQuoteId(e.target.value)} className={fieldCls}>
              <option value="">Ninguna</option>
              {quotes.map((q) => <option key={q.id} value={q.id}>{q.code} · {cleanName(q.customer.name)}</option>)}
            </select>
          </Field>
          <Field id="task-att" label="Atención">
            <select id="task-att" value={attentionId} onChange={(e) => setAttentionId(e.target.value)} className={fieldCls}>
              <option value="">Ninguna</option>
              {attentionViews.filter((v) => v.a.status !== "cancelada").map((v) => <option key={v.a.id} value={v.a.id}>{v.date.split("-").reverse().join("-")} {v.time} · {v.quote ? cleanName(v.quote.customer.name) : "—"}</option>)}
            </select>
          </Field>
        </div>
      </details>

      {error && <p role="alert" className="rounded-lg border-2 border-[#b42318] bg-white p-3 text-base font-bold text-[#b42318]">{error}</p>}
      <button type="submit" disabled={saving} className={btnPrimary + " !min-h-14 !text-base"}>{saving ? "Guardando…" : task ? "Guardar cambios" : "Crear tarea"}</button>
      <button type="button" onClick={onClose} className={btnGhost}>Cancelar</button>
    </form>
  );
}
