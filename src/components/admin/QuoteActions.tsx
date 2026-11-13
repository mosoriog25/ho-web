"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CalendarPlus, CheckSquare, Phone, WhatsappLogo } from "@phosphor-icons/react";
import { useAdmin } from "./AdminProvider";
import { AttentionChip } from "./attention-ui";
import ScheduleAttentionSheet from "./ScheduleAttentionSheet";
import TaskFormSheet from "./TaskFormSheet";
import { btnOutline, btnPrimary } from "./ui";
import { adminApi, useAdminData } from "@/lib/data/use-admin";
import { HoApiError, type Quote, type QuoteStepAction } from "@/lib/data/types";
import { isLive } from "@/lib/attentions";
import { formatDateLong } from "@/lib/chile-time";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
import { customerWhatsAppUrl, toTelHref } from "@/lib/phone";
import { msgHello } from "@/lib/messages";
import { shortName } from "@/lib/quote-tracking";

/** Llamar, WhatsApp y el flujo de la cotización: revisar -> responder -> confirmar. Quién responde y quién confirma sale de la sesión. */
export default function QuoteActions({ q }: { q: Quote }) {
  const { toast, user } = useAdmin();
  const busy = useRef(false); // un doble toque no repite la acción
  const { attentionViews, attentionsReady, tasksReady } = useAdminData();
  const [newTask, setNewTask] = useState(false);
  const [sched, setSched] = useState(false);
  const active = attentionViews.find((v) => v.a.quoteId === q.id && isLive(v.a.status));
  const last = active ?? [...attentionViews].reverse().find((v) => v.a.quoteId === q.id);
  const run = async (action: QuoteStepAction, msg: (by: string) => string, undo?: { action: QuoteStepAction; to?: "nueva" | "en_revision" }) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const r = await adminApi.quoteStep(q.id, action, { actor: user });
      if (r.outcome === "conflict") return toast("Esta cotización cambió mientras tanto. Revisa su estado actual.");
      if (r.outcome === "already") {
        const who = action === "respond" ? r.respondedBy : action === "confirm" ? r.confirmedBy : undefined;
        return toast(who ? `Ya estaba hecho por ${shortName(who)}. No se cambió nada.` : "Ya estaba hecho. No se cambió nada.");
      }
      const by = shortName(action === "confirm" ? r.confirmedBy : r.respondedBy) || shortName(user);
      toast(msg(by), undo ? [{ label: "Deshacer", onClick: () => void adminApi.quoteStep(q.id, undo.action, { actor: user, to: undo.to }).catch(() => toast("No se pudo deshacer.")) }] : []);
    } catch (e) {
      toast(e instanceof HoApiError ? e.message : "No se pudo guardar. Revisa tu conexión e intenta de nuevo.");
    } finally {
      busy.current = false;
    }
  };
  const prev = q.status === "en_revision" ? "en_revision" : "nueva";
  const primary = btnPrimary + " !min-h-12 !text-base";
  return (
    <div className="flex flex-col gap-2">
      {q.status === "nueva" && <button type="button" className={primary} onClick={() => void run("review", () => "Marcada en revisión", { action: "unreview" })}>Marcar en revisión</button>}
      {(q.status === "nueva" || q.status === "en_revision") && (
        <button type="button" className={q.status === "nueva" ? btnOutline + " !min-h-12" : primary} onClick={() => void run("respond", (by) => `Respondida por ${by}`, { action: "reopen", to: prev })}>Marcar como respondida</button>
      )}
      {q.status === "respondida" && <button type="button" className={primary} onClick={() => void run("confirm", (by) => `Confirmada por ${by}`, { action: "unconfirm" })}>Confirmar cotización</button>}
      {attentionsReady && (active ? (
        <div className="rounded-xl border border-carbon/30 bg-white p-3">
          <p className="text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-graphite">Atención agendada</p>
          <p className="text-lg font-extrabold leading-tight">{cap(formatDateLong(active.date))}, {active.time}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-3"><AttentionChip status={active.a.status} small /><Link href="/admin/agenda" className="text-base font-bold underline decoration-orange decoration-2 underline-offset-4">Ver en agenda</Link></div>
          <button type="button" className={btnOutline + " mt-3 !min-h-12"} onClick={() => setSched(true)}>Editar atención</button>
        </div>
      ) : (
        <button type="button" className={btnOutline + " !min-h-12"} onClick={() => setSched(true)}><CalendarPlus size={22} weight="bold" aria-hidden="true" /> {last ? "Agendar nueva atención" : "Agendar atención"}</button>
      ))}
      <div className="grid grid-cols-2 gap-2">
        <a href={toTelHref(q.customer.phone)} className={btnOutline + " !min-h-12"}><Phone size={22} weight="bold" aria-hidden="true" /> Llamar</a>
        <a href={customerWhatsAppUrl(q.customer.phone, msgHello(q.customer.name))} target="_blank" rel="noopener noreferrer" className={btnOutline + " !min-h-12"}><WhatsappLogo size={24} weight="fill" aria-hidden="true" /> WhatsApp</a>
      </div>
      {q.status === "confirmada" && <button type="button" className={btnOutline + " !min-h-12"} onClick={() => void run("unconfirm", () => "Confirmación quitada")}>Quitar confirmación</button>}
      {(q.status === "respondida" || q.status === "confirmada") && <button type="button" className={btnOutline + " !min-h-12"} onClick={() => void run("reopen", () => "Vuelta a revisión")}>Volver a revisión</button>}
      {tasksReady && <button type="button" className="press inline-flex min-h-12 items-center justify-center gap-2 text-base font-bold underline decoration-orange decoration-2 underline-offset-4" onClick={() => setNewTask(true)}><CheckSquare size={20} weight="bold" aria-hidden="true" /> Crear tarea para esta cotización</button>}
      {tasksReady && <TaskFormSheet open={newTask} onClose={() => setNewTask(false)} preset={{ quoteId: q.id, title: `Cotización ${q.code}: ` }} />}
      {attentionsReady && <ScheduleAttentionSheet open={sched} onClose={() => setSched(false)} quote={q} attention={active?.a} />}
    </div>
  );
}
