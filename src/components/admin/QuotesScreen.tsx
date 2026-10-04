"use client";

import { useState } from "react";
import { Phone, WhatsappLogo } from "@phosphor-icons/react";
import { useAdmin } from "./AdminProvider";
import { EmptyState, btnOutline, btnPrimary, cleanName, quoteLabel } from "./ui";
import { serviceById } from "@/config/services";
import { adminApi, useAdminData } from "@/lib/data/use-admin";
import type { Quote, QuoteStatus } from "@/lib/data/types";
import { customerWhatsAppUrl, toTelHref } from "@/lib/phone";
import { msgHello } from "@/lib/messages";
import { formatPlate } from "@/lib/validation";

const tabs: QuoteStatus[] = ["nueva", "en_revision", "respondida"];
const tabText: Record<QuoteStatus, string> = { nueva: "Nuevas", en_revision: "En revisión", respondida: "Respondidas" };
const emptyText: Record<QuoteStatus, string> = {
  nueva: "No hay cotizaciones nuevas.",
  en_revision: "No hay cotizaciones en revisión.",
  respondida: "Aún no has respondido cotizaciones.",
};

export default function QuotesScreen() {
  const data = useAdminData();
  const { toast } = useAdmin();
  const [tab, setTab] = useState<QuoteStatus>("nueva");
  if (!data.ready) return <div className="h-96 animate-pulse rounded-md bg-ivory/5 motion-reduce:animate-none" aria-busy="true" />;

  const by = (s: QuoteStatus) => data.quotes.filter((q) => q.status === s).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const list = by(tab);

  const move = async (q: Quote, to: QuoteStatus, msg: string) => {
    const prev = q.status;
    await adminApi.setQuoteStatus(q.id, to);
    toast(msg, [{ label: "Deshacer", onClick: () => void adminApi.setQuoteStatus(q.id, prev) }]);
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[2rem] font-bold leading-tight sm:text-4xl">Cotizaciones</h1>
      <div role="tablist" aria-label="Estado de las cotizaciones" className="grid grid-cols-3 gap-2">
        {tabs.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`press flex min-h-16 flex-col items-center justify-center rounded-md border-2 px-1 text-base font-bold ${tab === t ? "border-gold bg-gold text-navy-950" : "border-gold/30"}`}>
            {tabText[t]}
            <span className={`text-sm ${tab === t ? "" : "text-gold-light"}`}>{by(t).length}</span>
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState title={emptyText[tab]} text={tab === "nueva" ? "Cuando un cliente pida una cotización, aparecerá aquí." : undefined} />
      ) : (
        <ul className="flex flex-col gap-4" role="tabpanel">
          {list.map((q) => <QuoteCard key={q.id} q={q} onMove={move} />)}
        </ul>
      )}
    </div>
  );
}

function QuoteCard({ q, onMove }: { q: Quote; onMove: (q: Quote, to: QuoteStatus, msg: string) => void }) {
  const [more, setMore] = useState(false);
  const svc = serviceById(q.serviceId);
  const long = q.description.length > 110;
  return (
    <li className="rounded-md border border-gold/30 bg-navy-900 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xl font-bold">{cleanName(q.customer.name)}</p>
          <p className="text-base text-silver">{svc?.title}{q.vehicle?.brand ? ` · ${q.vehicle.brand} ${q.vehicle.model ?? ""}` : ""}{q.vehicle?.plate ? ` · ${formatPlate(q.vehicle.plate)}` : ""}</p>
        </div>
        <span className="shrink-0 rounded-full border border-gold/50 px-3 py-1 text-sm font-bold text-gold-light">{quoteLabel[q.status]}</span>
      </div>
      <p className={`mt-3 text-lg ${more ? "" : "line-clamp-3"}`}>{q.description}</p>
      {long && <button type="button" onClick={() => setMore((m) => !m)} className="press min-h-12 text-base font-bold text-gold-light underline underline-offset-4">{more ? "Ver menos" : "Ver más"}</button>}
      <p className="mt-2 text-base text-silver">{q.photos.length ? `${q.photos.length} fotos` : "Sin fotos"} · {new Date(q.createdAt).toLocaleDateString("es-CL", { day: "numeric", month: "long" })}</p>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <a href={toTelHref(q.customer.phone)} className={btnOutline}><Phone size={22} weight="bold" aria-hidden="true" /> Llamar</a>
        <a href={customerWhatsAppUrl(q.customer.phone, msgHello(q.customer.name))} target="_blank" rel="noopener noreferrer" className={btnOutline}><WhatsappLogo size={24} weight="fill" aria-hidden="true" /> WhatsApp</a>
      </div>
      <div className="mt-3">
        {q.status === "nueva" && <button type="button" className={btnPrimary + " !min-h-14 !text-base"} onClick={() => onMove(q, "en_revision", "Marcada en revisión")}>Marcar en revisión</button>}
        {q.status === "en_revision" && <button type="button" className={btnPrimary + " !min-h-14 !text-base"} onClick={() => onMove(q, "respondida", "Marcada como respondida")}>Marcar respondida</button>}
        {q.status === "respondida" && <button type="button" className={btnOutline} onClick={() => onMove(q, "en_revision", "Vuelta a revisión")}>Volver a revisión</button>}
      </div>
    </li>
  );
}
