"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Phone, WhatsappLogo } from "@phosphor-icons/react";
import { useAdmin } from "./AdminProvider";
import { AttentionChip, attentionIcon } from "./attention-ui";
import ScheduleAttentionSheet from "./ScheduleAttentionSheet";
import TaskFormSheet from "./TaskFormSheet";
import { ConfirmDialog, PlateChip, Sheet, btnOutline, btnPrimary, cleanName } from "./ui";
import { serviceById } from "@/config/services";
import { durationLabel } from "@/lib/attention-time";
import { ATTENTION_STATUSES, attentionLabel, isCancelled, type AttentionView } from "@/lib/attentions";
import { formatDateLong } from "@/lib/chile-time";
import { HoApiError, type AttentionStatus } from "@/lib/data/types";
import { adminApi, useAdminData } from "@/lib/data/use-admin";
import { msgHello } from "@/lib/messages";
import { customerWhatsAppUrl, toTelHref } from "@/lib/phone";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const k = "text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-graphite";

/** Panel de una atención: datos, cotización vinculada y acciones (estado, editar/reprogramar, cancelar). Lee siempre el dato vivo. */
export default function AttentionDetail({ id, onClose }: { id: string | null; onClose: () => void }) {
  const data = useAdminData();
  const v = id ? data.attentionViews.find((x) => x.a.id === id) : undefined;
  return (
    <Sheet open={!!v} onClose={onClose} title="Atención">
      {v && <Body v={v} onClose={onClose} />}
    </Sheet>
  );
}

function Body({ v, onClose }: { v: AttentionView; onClose: () => void }) {
  const { toast } = useAdmin();
  const { team, tasksReady } = useAdminData();
  const [edit, setEdit] = useState(false);
  const [newTask, setNewTask] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const busy = useRef(false);
  const { a, quote } = v;
  const svc = quote ? serviceById(quote.serviceId) : undefined;
  const who = a.assignedTo ? team.find((m) => m.id === a.assignedTo)?.name : undefined;

  const change = async (to: AttentionStatus) => {
    if (busy.current) return;
    busy.current = true;
    const prev = a.status;
    try {
      await adminApi.setAttentionStatus(a.id, to, a.updatedAt);
    } catch (e) {
      toast(e instanceof HoApiError ? e.message : "No se pudo guardar. Revisa tu conexión e intenta de nuevo.");
      return;
    } finally {
      busy.current = false;
    }
    toast(`Atención ${attentionLabel[to].toLowerCase()}`, to === "cancelada" ? [{ label: "Deshacer", onClick: () => void adminApi.setAttentionStatus(a.id, prev).catch(() => toast("No se pudo deshacer.")) }] : []);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <AttentionChip status={a.status} />
        <p className="mt-3 font-display text-2xl font-extrabold leading-tight">{cap(formatDateLong(v.date))}</p>
        <p className="text-xl font-semibold text-graphite">{v.time} a {v.endTime} · {durationLabel(v.durationMin)}</p>
      </div>

      {quote ? (
        <div className="grid gap-4 rounded-xl border border-mist bg-warm p-4">
          <div><p className={k}>Cliente</p><p className="text-xl font-extrabold leading-tight">{cleanName(quote.customer.name)}</p><p className="text-base font-semibold text-graphite">{quote.customer.phone}</p></div>
          {svc && <div><p className={k}>Servicio</p><p className="text-lg font-semibold">{svc.title}</p></div>}
          {(quote.vehicle?.brand || quote.vehicle?.plate) && (
            <div>
              <p className={k}>Vehículo</p>
              {quote.vehicle?.brand && <p className="text-lg font-semibold">{quote.vehicle.brand} {quote.vehicle.model}</p>}
              {quote.vehicle?.plate && <div className="mt-1"><PlateChip plate={quote.vehicle.plate} /></div>}
            </div>
          )}
          <div><p className={k}>Lo que cuenta el cliente</p><p className="whitespace-pre-line text-base">{quote.description}</p></div>
        </div>
      ) : (
        <p className="rounded-lg border-2 border-dashed border-steel/60 p-3 text-base text-graphite">No se encontró la cotización vinculada.</p>
      )}

      {(a.notes || who) && (
        <div className="grid gap-3">
          {who && <div><p className={k}>Responsable</p><p className="text-lg font-semibold">{who}</p></div>}
          {a.notes && <div><p className={k}>Observaciones internas</p><p className="whitespace-pre-line text-lg">{a.notes}</p></div>}
        </div>
      )}

      {quote && <Link href={`/admin/cotizaciones/${quote.id}`} onClick={onClose} className={btnOutline}>Ver cotización {quote.code}</Link>}
      {quote && (
        <div className="grid grid-cols-2 gap-3">
          <a href={toTelHref(quote.customer.phone)} className={btnOutline}><Phone size={22} weight="bold" aria-hidden="true" /> Llamar</a>
          <a href={customerWhatsAppUrl(quote.customer.phone, msgHello(quote.customer.name))} target="_blank" rel="noopener noreferrer" className={btnOutline}><WhatsappLogo size={24} weight="fill" aria-hidden="true" /> WhatsApp</a>
        </div>
      )}

      <section aria-label="Cambiar estado" className="flex flex-col gap-2">
        <p className={k}>Estado</p>
        <div className="grid grid-cols-2 gap-2">
          {ATTENTION_STATUSES.filter((s) => s !== "cancelada").map((s) => {
            const Icon = attentionIcon[s];
            const on = a.status === s;
            return (
              <button key={s} type="button" aria-pressed={on} disabled={on} onClick={() => void change(s)} className={`press inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border-2 px-3 text-base font-bold ${on ? "border-carbon bg-carbon text-white" : "border-steel bg-white text-carbon hover:border-carbon"}`}>
                <Icon size={18} weight="bold" aria-hidden="true" /> {attentionLabel[s]}
              </button>
            );
          })}
        </div>
      </section>

      {tasksReady && <button type="button" className={btnOutline + " !min-h-12"} onClick={() => setNewTask(true)}>Crear tarea para esta atención</button>}
      <div className="flex flex-col gap-3">
        {!isCancelled(a.status) && quote && <button type="button" className={btnPrimary + " !min-h-14 !text-base"} onClick={() => setEdit(true)}>Editar o reprogramar</button>}
        {isCancelled(a.status) ? (
          <button type="button" className={btnOutline} onClick={() => void change("pendiente")}>Reactivar atención</button>
        ) : (
          <button type="button" className="press inline-flex min-h-12 items-center justify-center rounded-lg text-base font-bold text-[#b42318] underline underline-offset-4" onClick={() => setConfirmCancel(true)}>Cancelar atención</button>
        )}
      </div>

      {tasksReady && <TaskFormSheet open={newTask} onClose={() => setNewTask(false)} preset={{ attentionId: a.id, quoteId: quote?.id, dueAt: a.startAt, title: quote ? `Atención ${quote.code}: ` : undefined }} />}
      {quote && <ScheduleAttentionSheet open={edit} onClose={() => setEdit(false)} quote={quote} attention={a} />}
      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={async () => { setConfirmCancel(false); await change("cancelada"); }}
        title="¿Cancelar esta atención?"
        text="Se conserva en el historial como cancelada y deja de contar como atención vigente. La cotización no se borra."
        confirmLabel="Sí, cancelar atención"
      />
    </div>
  );
}
