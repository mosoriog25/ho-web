"use client";

import Link from "next/link";
import { useState } from "react";
import { Camera, CaretRight, MagnifyingGlass, Plus } from "@phosphor-icons/react";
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
  const [query, setQuery] = useState("");
  if (!data.ready) return <LoadingState />;

  const by = (s: QuoteStatus) => data.quotes.filter((q) => q.status === s).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const term = query.trim().toLowerCase();
  const hay = (q: Quote) => [q.customer.name, q.customer.phone, q.code, q.vehicle?.plate, q.vehicle?.brand, q.vehicle?.model, serviceTitle(q.serviceId)].filter(Boolean).join(" ").toLowerCase();
  // Con texto en la búsqueda se mira en todas las cotizaciones, sin importar la pestaña.
  const list = term ? data.quotes.filter((q) => hay(q).includes(term)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : by(tab);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Cotizaciones">
        <Link href="/admin/cotizaciones/nueva" className={`${btnPrimary} !min-h-12 !w-auto !px-4 !text-base`}><Plus size={20} weight="bold" aria-hidden="true" /> Agregar</Link>
      </PageHeader>
      <QuotesNav current="lista" />
      <label className="relative block">
        <span className="sr-only">Buscar cotizaciones</span>
        <MagnifyingGlass size={20} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-graphite" />
        <input type="search" enterKeyHint="search" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nombre, patente o código" className="block min-h-12 w-full rounded-full border border-steel/50 bg-white pl-11 pr-4 text-base text-carbon placeholder:text-graphite/70 focus:border-carbon" />
      </label>
      <div role="tablist" aria-label="Estado de las cotizaciones" className={`admin-chips ${term ? "opacity-50" : ""}`}>
        {tabs.map((t) => {
          const n = by(t).length;
          return (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="admin-chip">
              {tabText[t]}
              <span className={`grid min-w-5 place-items-center rounded-full px-1 text-[0.75rem] font-extrabold leading-5 ${t === "nueva" && n > 0 ? "bg-orange text-carbon" : tab === t ? "bg-white/20" : "bg-mist"}`}>{n}</span>
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <EmptyState title={term ? "Ninguna cotización coincide" : emptyText[tab]} text={!term && tab === "nueva" ? "Cuando un cliente pida una cotización, aparecerá aquí. Si te escribió por WhatsApp o te llamó, usa «Agregar cotización»." : undefined} />
      ) : (
        <ul className="flex flex-col gap-3" role="tabpanel">
          {list.map((q) => <QuoteCard key={q.id} q={q} />)}
        </ul>
      )}
    </div>
  );
}

function QuoteCard({ q }: { q: Quote }) {
  const vehicle = q.vehicle?.brand ? `${q.vehicle.brand} ${q.vehicle.model ?? ""}`.trim() : "";
  return (
    <li className={`admin-card overflow-hidden ${q.status === "nueva" ? "border-l-[4px] border-l-orange" : ""}`}>
      <Link href={`/admin/cotizaciones/${q.id}`} className="press block px-3.5 pb-3 pt-3 hover:bg-warm">
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 flex-1 break-words text-[1.0625rem] font-extrabold leading-tight">{cleanName(q.customer.name)}</p>
          <QuoteChip status={q.status} />
        </div>
        <p className="mt-0.5 break-words text-[0.9375rem] leading-snug text-graphite">{[serviceTitle(q.serviceId), vehicle].filter(Boolean).join(" · ")}</p>
        {(q.vehicle?.plate || q.source !== "web") && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {q.vehicle?.plate && <PlateChip plate={q.vehicle.plate} />}
            {q.source !== "web" && <span className="inline-flex rounded-full border border-steel/60 px-2 py-px text-[0.6875rem] font-bold uppercase tracking-[0.04em] text-graphite">Manual · {sourceLabel(q.source)}</span>}
          </div>
        )}
        {q.description && <p className="mt-2 line-clamp-2 text-[0.9375rem] leading-snug">{q.description}</p>}
        {q.photos.length > 0 && (
          <ul className="mt-2 flex gap-1.5" aria-label={`${q.photos.length} fotos`}>
            {q.photos.slice(0, 5).map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <li key={i}><img src={src} alt="" width={96} height={96} className="size-12 rounded-lg object-cover" /></li>
            ))}
          </ul>
        )}
        <TrackingLines q={q} className="mt-2 [&_li]:text-sm" />
        <p className="mt-2 flex items-center gap-1.5 text-sm text-graphite">
          <Camera size={16} aria-hidden="true" /> {q.photos.length ? `${q.photos.length} ${q.photos.length === 1 ? "foto" : "fotos"}` : "Sin fotos"} · {new Date(q.createdAt).toLocaleDateString("es-CL", { day: "numeric", month: "short" })}
          <span className="ml-auto inline-flex items-center gap-1 font-bold text-carbon">Ver detalle <CaretRight size={14} weight="bold" aria-hidden="true" /></span>
        </p>
      </Link>
      <div className="border-t border-mist px-3 py-2.5"><QuoteActions q={q} /></div>
    </li>
  );
}
