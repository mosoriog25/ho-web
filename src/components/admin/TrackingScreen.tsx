"use client";

import Link from "next/link";
import { useState } from "react";
import { QuotesNav } from "./QuotesNav";
import { EmptyState, LoadingState, PageHeader, PlateChip, QuoteChip, TrackingLines, cleanName } from "./ui";
import { useAdminData } from "@/lib/data/use-admin";
import type { Quote, QuoteStatus } from "@/lib/data/types";
import { serviceTitle } from "@/lib/manual-quote";
import { inTab, STATUS_FILTERS, TRACKING_TABS, trackingList, type TrackingTab } from "@/lib/quote-tracking";

const emptyText: Record<TrackingTab, string> = {
  todas: "Todavía no hay cotizaciones.",
  diego: "Diego todavía no ha respondido cotizaciones.",
  cristobal: "Cristóbal todavía no ha respondido cotizaciones.",
  sin_responder: "No hay cotizaciones sin responder.",
};

/** Seguimiento de cotizaciones: web y manuales, por quién las respondió (no por la persona asignada). */
export default function TrackingScreen() {
  const data = useAdminData();
  const [tab, setTab] = useState<TrackingTab>("todas");
  const [status, setStatus] = useState<"todos" | QuoteStatus>("todos");
  if (!data.ready) return <LoadingState />;
  const list = trackingList(data.quotes, tab, status);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Seguimiento" sub="Quién respondió y quién confirmó cada cotización." />
      <QuotesNav current="seguimiento" />

      <div role="tablist" aria-label="Quién respondió" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {TRACKING_TABS.map((t) => {
          const n = data.quotes.filter((q) => inTab(q, t.id) && (status === "todos" || q.status === status)).length;
          const on = tab === t.id;
          return (
            <button key={t.id} type="button" role="tab" aria-selected={on} onClick={() => setTab(t.id)} className={`press flex min-h-16 flex-col items-center justify-center rounded-lg border-2 px-1 text-[0.9375rem] font-bold ${on ? "border-carbon bg-carbon text-white" : "border-steel bg-white text-carbon"}`}>
              {t.label}
              <span className={`mt-0.5 grid min-w-6 place-items-center rounded-full px-1.5 text-sm font-extrabold ${t.id === "sin_responder" && n > 0 ? "bg-orange text-carbon" : on ? "text-white" : "text-graphite"}`}>{n}</span>
            </button>
          );
        })}
      </div>

      <div role="group" aria-label="Filtrar por estado" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {STATUS_FILTERS.map((f) => (
          <button key={f.id} type="button" aria-pressed={status === f.id} onClick={() => setStatus(f.id)} className={`press min-h-12 shrink-0 rounded-full border-2 px-4 text-base font-bold ${status === f.id ? "border-carbon bg-carbon text-white" : "border-steel bg-white text-carbon"}`}>{f.label}</button>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState title={status === "todos" ? emptyText[tab] : "No hay cotizaciones con ese filtro."} text={status === "todos" ? undefined : "Prueba con otro estado o con «Todos»."} />
      ) : (
        <ul className="flex flex-col gap-3" role="tabpanel">
          {list.map((q) => <Row key={q.id} q={q} />)}
        </ul>
      )}
      <p className="text-center text-sm text-graphite">Las cotizaciones antiguas pueden no mostrar quién las respondió: ese dato no se registraba.</p>
    </div>
  );
}

function Row({ q }: { q: Quote }) {
  const vehicle = [q.vehicle?.brand, q.vehicle?.model].filter(Boolean).join(" ");
  return (
    <li className="overflow-hidden rounded-xl border border-mist bg-white">
      <Link href={`/admin/cotizaciones/${q.id}`} className="press block p-4 hover:bg-warm">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xl font-extrabold leading-tight">{cleanName(q.customer.name)}</p>
            <p className="mt-0.5 text-base font-semibold text-graphite">{serviceTitle(q.serviceId)}{vehicle ? ` · ${vehicle}` : ""}</p>
            {q.vehicle?.plate && <div className="mt-1.5"><PlateChip plate={q.vehicle.plate} /></div>}
          </div>
          <QuoteChip status={q.status} />
        </div>
        <TrackingLines q={q} className="mt-2" />
        {!q.respondedBy && (q.status === "nueva" || q.status === "en_revision") && <p className="mt-2 text-base font-semibold text-graphite">Sin responder</p>}
        <p className="mt-2 inline-flex min-h-12 items-center text-base font-bold underline decoration-orange decoration-2 underline-offset-4">Abrir cotización</p>
      </Link>
    </li>
  );
}
