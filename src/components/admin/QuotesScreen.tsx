"use client";

import Link from "next/link";
import { useState } from "react";
import { Camera } from "@phosphor-icons/react";
import QuoteActions from "./QuoteActions";
import { EmptyState, cleanName, quoteLabel } from "./ui";
import { serviceById } from "@/config/services";
import { useAdminData } from "@/lib/data/use-admin";
import type { Quote, QuoteStatus } from "@/lib/data/types";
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
  const [tab, setTab] = useState<QuoteStatus>("nueva");
  if (!data.ready) return <div className="h-96 animate-pulse rounded-md bg-ivory/5 motion-reduce:animate-none" aria-busy="true" />;

  const by = (s: QuoteStatus) => data.quotes.filter((q) => q.status === s).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const list = by(tab);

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
          {list.map((q) => <QuoteCard key={q.id} q={q} />)}
        </ul>
      )}
    </div>
  );
}

function QuoteCard({ q }: { q: Quote }) {
  const svc = serviceById(q.serviceId);
  return (
    <li className="rounded-md border border-gold/30 bg-navy-900 p-4 sm:p-5">
      <Link href={`/admin/cotizaciones/${q.id}`} className="block">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xl font-bold">{cleanName(q.customer.name)}</p>
            <p className="text-base text-silver">{svc?.title}{q.vehicle?.brand ? ` · ${q.vehicle.brand} ${q.vehicle.model ?? ""}` : ""}{q.vehicle?.plate ? ` · ${formatPlate(q.vehicle.plate)}` : ""}</p>
          </div>
          <span className="shrink-0 rounded-full border border-gold/50 px-3 py-1 text-sm font-bold text-gold-light">{quoteLabel[q.status]}</span>
        </div>
        {q.photos.length > 0 ? (
          <ul className="mt-3 grid grid-cols-4 gap-2" aria-label={`${q.photos.length} fotos`}>
            {q.photos.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <li key={i}><img src={src} alt="" width={160} height={160} className="aspect-square w-full rounded object-cover" /></li>
            ))}
          </ul>
        ) : null}
        <p className="mt-3 line-clamp-3 text-lg">{q.description}</p>
        <p className="mt-2 flex items-center gap-1.5 text-base text-silver">
          <Camera size={18} aria-hidden="true" /> {q.photos.length ? `${q.photos.length} ${q.photos.length === 1 ? "foto" : "fotos"}` : "Sin fotos"} · {new Date(q.createdAt).toLocaleDateString("es-CL", { day: "numeric", month: "long" })}
        </p>
        <p className="mt-2 inline-flex min-h-12 items-center text-base font-bold text-gold-light underline underline-offset-4">Ver cotización completa</p>
      </Link>
      <div className="mt-3"><QuoteActions q={q} /></div>
    </li>
  );
}
