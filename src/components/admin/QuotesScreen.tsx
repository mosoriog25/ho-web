"use client";

import Link from "next/link";
import { useState } from "react";
import { Camera, Plus } from "@phosphor-icons/react";
import QuoteActions from "./QuoteActions";
import { EmptyState, LoadingState, PageHeader, PlateChip, QuoteChip, TrackingLines, btnPrimary, cleanName } from "./ui";
import { QuotesNav } from "./QuotesNav";
import { serviceTitle, sourceLabel } from "@/lib/manual-quote";
import { useAdminData } from "@/lib/data/use-admin";
import type { Quote, QuoteStatus } from "@/lib/data/types";

const tabs: QuoteStatus[] = ["nueva", "en_revision", "respondida", "confirmada"];
const tabText: Record<QuoteStatus, string> = { nueva: "Nuevas", en_revision: "En revisión", respondida: "Respondidas", confirmada: "Confirmadas" };
const emptyText: Record<QuoteStatus, string> = {
  nueva: "No hay cotizaciones nuevas.",
  en_revision: "No hay cotizaciones en revisión.",
  respondida: "No hay cotizaciones respondidas pendientes de confirmar.",
  confirmada: "Aún no hay cotizaciones confirmadas.",
};

export default function QuotesScreen() {
  const data = useAdminData();
  const [tab, setTab] = useState<QuoteStatus>("nueva");
  if (!data.ready) return <LoadingState />;

  const by = (s: QuoteStatus) => data.quotes.filter((q) => q.status === s).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const list = by(tab);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Cotizaciones" />
      <QuotesNav current="lista" />
      <Link href="/admin/cotizaciones/nueva" className={`${btnPrimary} !min-h-14 !text-base`}><Plus size={22} weight="bold" aria-hidden="true" /> Agregar cotización</Link>
      <div role="tablist" aria-label="Estado de las cotizaciones" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tabs.map((t) => {
          const n = by(t).length;
          const on = tab === t;
          return (
            <button key={t} type="button" role="tab" aria-selected={on} onClick={() => setTab(t)} className={`press flex min-h-16 flex-col items-center justify-center rounded-lg border-2 px-1 text-[0.9375rem] font-bold ${on ? "border-carbon bg-carbon text-white" : "border-steel bg-white text-carbon"}`}>
              {tabText[t]}
              <span className={`mt-0.5 grid min-w-6 place-items-center rounded-full px-1.5 text-sm font-extrabold ${t === "nueva" && n > 0 ? "bg-orange text-carbon" : on ? "text-white" : "text-graphite"}`}>{n}</span>
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <EmptyState title={emptyText[tab]} text={tab === "nueva" ? "Cuando un cliente pida una cotización, aparecerá aquí. Si te escribió por WhatsApp o te llamó, usa «Agregar cotización»." : undefined} />
      ) : (
        <ul className="flex flex-col gap-4" role="tabpanel">
          {list.map((q) => <QuoteCard key={q.id} q={q} />)}
        </ul>
      )}
    </div>
  );
}

function QuoteCard({ q }: { q: Quote }) {
  return (
    <li className={`overflow-hidden rounded-xl border border-mist bg-white ${q.status === "nueva" ? "border-l-[6px] border-l-orange" : ""}`}>
      <Link href={`/admin/cotizaciones/${q.id}`} className="press block p-4 hover:bg-warm sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xl font-extrabold leading-tight">{cleanName(q.customer.name)}</p>
            <p className="mt-0.5 text-base font-semibold text-graphite">{serviceTitle(q.serviceId)}{q.vehicle?.brand ? ` · ${q.vehicle.brand} ${q.vehicle.model ?? ""}` : ""}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {q.vehicle?.plate && <PlateChip plate={q.vehicle.plate} />}
              {q.source !== "web" && <span className="inline-flex rounded-full border border-steel px-2.5 py-0.5 text-[0.75rem] font-bold uppercase tracking-[0.06em] text-graphite">Manual · {sourceLabel(q.source)}</span>}
            </div>
          </div>
          <QuoteChip status={q.status} />
        </div>
        {q.photos.length > 0 ? (
          <ul className="mt-3 grid grid-cols-4 gap-2" aria-label={`${q.photos.length} fotos`}>
            {q.photos.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <li key={i}><img src={src} alt="" width={160} height={160} className="aspect-square w-full rounded-lg object-cover" /></li>
            ))}
          </ul>
        ) : null}
        {q.description && <p className="mt-3 line-clamp-3 text-lg">{q.description}</p>}
        <TrackingLines q={q} className="mt-2" />
        <p className="mt-2 flex items-center gap-1.5 text-base text-graphite">
          <Camera size={18} aria-hidden="true" /> {q.photos.length ? `${q.photos.length} ${q.photos.length === 1 ? "foto" : "fotos"}` : "Sin fotos"} · {new Date(q.createdAt).toLocaleDateString("es-CL", { day: "numeric", month: "long" })}
        </p>
        <p className="mt-2 inline-flex min-h-12 items-center text-base font-bold underline decoration-orange decoration-2 underline-offset-4">Ver cotización completa</p>
      </Link>
      <div className="border-t border-mist p-4 sm:px-5"><QuoteActions q={q} /></div>
    </li>
  );
}
