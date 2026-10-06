"use client";

import { useRef } from "react";
import { Phone, WhatsappLogo } from "@phosphor-icons/react";
import { useAdmin } from "./AdminProvider";
import { btnOutline, btnPrimary } from "./ui";
import { adminApi } from "@/lib/data/use-admin";
import type { Quote, QuoteStatus } from "@/lib/data/types";
import { customerWhatsAppUrl, toTelHref } from "@/lib/phone";
import { msgHello } from "@/lib/messages";

/** Llamar, WhatsApp y cambio de estado de una cotización (con "Deshacer"). */
export default function QuoteActions({ q }: { q: Quote }) {
  const { toast } = useAdmin();
  const busy = useRef(false); // un doble toque no repite el cambio
  const move = async (to: QuoteStatus, msg: string) => {
    if (busy.current) return;
    busy.current = true;
    const prev = q.status;
    try {
      await adminApi.setQuoteStatus(q.id, to);
    } catch {
      return toast("No se pudo guardar. Revisa tu conexión e intenta de nuevo.");
    } finally {
      busy.current = false;
    }
    toast(msg, [{ label: "Deshacer", onClick: () => void adminApi.setQuoteStatus(q.id, prev).catch(() => toast("No se pudo deshacer.")) }]);
  };
  return (
    <div className="flex flex-col gap-3">
      {q.status === "nueva" && <button type="button" className={btnPrimary + " !min-h-14 !text-base"} onClick={() => void move("en_revision", "Marcada en revisión")}>Marcar en revisión</button>}
      {q.status === "en_revision" && <button type="button" className={btnPrimary + " !min-h-14 !text-base"} onClick={() => void move("respondida", "Marcada como respondida")}>Marcar respondida</button>}
      <div className="grid grid-cols-2 gap-3">
        <a href={toTelHref(q.customer.phone)} className={btnOutline}><Phone size={22} weight="bold" aria-hidden="true" /> Llamar</a>
        <a href={customerWhatsAppUrl(q.customer.phone, msgHello(q.customer.name))} target="_blank" rel="noopener noreferrer" className={btnOutline}><WhatsappLogo size={24} weight="fill" aria-hidden="true" /> WhatsApp</a>
      </div>
      {q.status === "respondida" && <button type="button" className={btnOutline} onClick={() => void move("en_revision", "Vuelta a revisión")}>Volver a revisión</button>}
    </div>
  );
}
