"use client";

import { useRef, useState } from "react";
import { useAdmin } from "./AdminProvider";
import { Field, Sheet, btnGhost, btnPrimary, fieldCls } from "./ui";
import { serviceById } from "@/config/services";
import { DEFAULT_DURATION_MIN, DURATION_OPTIONS, addMinutesIso, durationLabel, durationMinutes, isoToWall, wallToIso } from "@/lib/attention-time";
import { nowInZone } from "@/lib/chile-time";
import { HoApiError, type Attention, type Quote } from "@/lib/data/types";
import { adminApi, useAdminData } from "@/lib/data/use-admin";
import { formatPlate } from "@/lib/validation";

const TZ = "America/Santiago";

/**
 * "Agendar atención" (o editar/reprogramar una existente). No pide de nuevo lo que ya está en la cotización: solo fecha, hora,
 * duración y observaciones. Nunca cierra ni avisa "listo" hasta que el servidor confirmó el guardado.
 */
export default function ScheduleAttentionSheet({ open, onClose, quote, attention }: { open: boolean; onClose: () => void; quote: Quote; attention?: Attention }) {
  return (
    <Sheet open={open} onClose={onClose} title={attention ? "Editar atención" : "Agendar atención"}>
      <ScheduleForm onClose={onClose} quote={quote} attention={attention} />
    </Sheet>
  );
}

// El contenido del Sheet solo existe mientras está abierto: así cada apertura empieza con el formulario limpio.
function ScheduleForm({ onClose, quote, attention }: { onClose: () => void; quote: Quote; attention?: Attention }) {
  const { team } = useAdminData();
  const { toast } = useAdmin();
  const editing = !!attention;
  const init = attention ? isoToWall(attention.startAt) : { date: "", time: "09:00" };
  const [date, setDate] = useState(init.date);
  const [time, setTime] = useState(init.time);
  const [dur, setDur] = useState(attention ? durationMinutes(attention.startAt, attention.endAt) : DEFAULT_DURATION_MIN);
  const [notes, setNotes] = useState(attention?.notes ?? "");
  const [assignee, setAssignee] = useState(attention?.assignedTo ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const svc = serviceById(quote.serviceId);
  const today = nowInZone(TZ).date;
  const durations = [...new Set<number>([...DURATION_OPTIONS, dur])].sort((a, b) => a - b);
  const past = !!date && !!time && wallToIso(date, time) < new Date().toISOString();

  const save = async () => {
    if (busy.current) return; // un doble toque no guarda dos veces
    if (!date || !time) return setError("Elige la fecha y la hora de la atención.");
    busy.current = true;
    setSaving(true);
    setError(null);
    const startAt = wallToIso(date, time);
    const endAt = addMinutesIso(startAt, dur);
    try {
      if (attention) await adminApi.updateAttention(attention.id, { startAt, endAt, notes: notes.trim() || null, assignedTo: assignee || null }, attention.updatedAt);
      else await adminApi.createAttention({ quoteId: quote.id, startAt, endAt, notes: notes.trim() || undefined, assignedTo: assignee || null });
    } catch (e) {
      setError(e instanceof HoApiError ? e.message : "No se pudo guardar. Revisa tu conexión e intenta de nuevo.");
      return;
    } finally {
      busy.current = false;
      setSaving(false);
    }
    toast(editing ? "Atención actualizada" : "Atención agendada");
    onClose();
  };

  return (
    <>
      <div className="rounded-lg bg-warm p-3">
        <p className="text-lg font-extrabold leading-tight">{quote.customer.name.replace(/\s*\(demo\)/i, "")}</p>
        <p className="text-base text-graphite">{svc?.title}{quote.vehicle?.brand ? ` · ${quote.vehicle.brand} ${quote.vehicle.model ?? ""}` : ""}{quote.vehicle?.plate ? ` · ${formatPlate(quote.vehicle.plate)}` : ""}</p>
        <p className="text-sm text-graphite">Cotización {quote.code}</p>
      </div>

      <form className="mt-4 flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
        <div className="grid grid-cols-2 gap-3">
          <Field id="att-date" label="Fecha">
            <input id="att-date" type="date" required value={date} min={editing ? undefined : today} onChange={(e) => setDate(e.target.value)} className={fieldCls} />
          </Field>
          <Field id="att-time" label="Hora">
            <input id="att-time" type="time" required value={time} step={300} onChange={(e) => setTime(e.target.value)} className={fieldCls} />
          </Field>
        </div>
        {past && <p role="note" className="-mt-2 text-base font-semibold text-graphite">Ojo: esa fecha y hora ya pasaron.</p>}
        <Field id="att-dur" label="Duración estimada">
          <select id="att-dur" value={dur} onChange={(e) => setDur(Number(e.target.value))} className={fieldCls}>
            {durations.map((m) => <option key={m} value={m}>{durationLabel(m)}</option>)}
          </select>
        </Field>
        {team.length > 0 && (
          <Field id="att-who" label="Responsable" optional>
            <select id="att-who" value={assignee} onChange={(e) => setAssignee(e.target.value)} className={fieldCls}>
              <option value="">Sin responsable</option>
              {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
        )}
        <Field id="att-notes" label="Observaciones internas" optional>
          <textarea id="att-notes" value={notes} maxLength={2000} rows={3} onChange={(e) => setNotes(e.target.value)} className={`${fieldCls} min-h-24 py-3`} />
        </Field>
        {error && <p role="alert" className="rounded-lg border-2 border-[#b42318] bg-white p-3 text-base font-bold text-[#b42318]">{error}</p>}
        <button type="submit" disabled={saving} className={btnPrimary + " !min-h-14 !text-base"}>{saving ? "Guardando…" : editing ? "Guardar cambios" : "Confirmar y agendar"}</button>
        <button type="button" onClick={onClose} className={btnGhost}>Cancelar</button>
      </form>
    </>
  );
}
