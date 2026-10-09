"use client";

import { useRef } from "react";
import { Phone, WhatsappLogo } from "@phosphor-icons/react";
import { useAdmin } from "./AdminProvider";
import { btnOutline, btnPrimary } from "./ui";
import { adminApi } from "@/lib/data/use-admin";
import { HoApiError, type Quote, type QuoteStepAction } from "@/lib/data/types";
import { customerWhatsAppUrl, toTelHref } from "@/lib/phone";
import { msgHello } from "@/lib/messages";
import { shortName } from "@/lib/quote-tracking";

/** Llamar, WhatsApp y el flujo de la cotización: revisar -> responder -> confirmar. Quién responde y quién confirma sale de la sesión. */
export default function QuoteActions({ q }: { q: Quote }) {
  const { toast, user } = useAdmin();
  const busy = useRef(false); // un doble toque no repite la acción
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
  const primary = btnPrimary + " !min-h-14 !text-base";
  return (
    <div className="flex flex-col gap-3">
      {q.status === "nueva" && <button type="button" className={primary} onClick={() => void run("review", () => "Marcada en revisión", { action: "unreview" })}>Marcar en revisión</button>}
      {(q.status === "nueva" || q.status === "en_revision") && (
        <button type="button" className={q.status === "nueva" ? btnOutline : primary} onClick={() => void run("respond", (by) => `Respondida por ${by}`, { action: "reopen", to: prev })}>Marcar como respondida</button>
      )}
      {q.status === "respondida" && <button type="button" className={primary} onClick={() => void run("confirm", (by) => `Confirmada por ${by}`, { action: "unconfirm" })}>Confirmar cotización</button>}
      <div className="grid grid-cols-2 gap-3">
        <a href={toTelHref(q.customer.phone)} className={btnOutline}><Phone size={22} weight="bold" aria-hidden="true" /> Llamar</a>
        <a href={customerWhatsAppUrl(q.customer.phone, msgHello(q.customer.name))} target="_blank" rel="noopener noreferrer" className={btnOutline}><WhatsappLogo size={24} weight="fill" aria-hidden="true" /> WhatsApp</a>
      </div>
      {q.status === "confirmada" && <button type="button" className={btnOutline} onClick={() => void run("unconfirm", () => "Confirmación quitada")}>Quitar confirmación</button>}
      {(q.status === "respondida" || q.status === "confirmada") && <button type="button" className={btnOutline} onClick={() => void run("reopen", () => "Vuelta a revisión")}>Volver a revisión</button>}
    </div>
  );
}
