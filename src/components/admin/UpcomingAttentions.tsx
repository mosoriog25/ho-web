"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import AttentionDetail from "./AttentionDetail";
import { AttentionChip } from "./attention-ui";
import { SectionTitle, cleanName } from "./ui";
import { upcoming } from "@/lib/attentions";
import { addDays, formatDayShort, nowInZone } from "@/lib/chile-time";
import { useAdminData } from "@/lib/data/use-admin";

const nowMs = () => new Date().getTime();

/** "Próximas atenciones" del panel principal: las 4 más cercanas y acceso a la agenda completa. No se muestra si la agenda no está activa. */
export default function UpcomingAttentions() {
  const data = useAdminData();
  const [open, setOpen] = useState<string | null>(null);
  if (!data.ready || !data.attentionsReady) return null;
  const now = nowInZone("America/Santiago");
  const next = new Set(upcoming(data.attentions, nowMs(), 4).map((a) => a.id));
  const list = data.attentionViews.filter((v) => next.has(v.a.id));
  const label = (d: string) => (d === now.date ? "Hoy" : d === addDays(now.date, 1) ? "Mañana" : `${formatDayShort(d).weekday} ${formatDayShort(d).day}`);

  return (
    <section aria-labelledby="proximas" className="admin-in flex flex-col gap-3">
      <SectionTitle id="proximas" count={list.length} right={<Link href="/admin/agenda" className="press inline-flex min-h-12 shrink-0 items-center gap-1.5 whitespace-nowrap text-base font-bold underline decoration-orange decoration-2 underline-offset-4">Ver agenda <ArrowRight size={18} weight="bold" aria-hidden="true" /></Link>}>Próximas atenciones</SectionTitle>
      {list.length === 0 ? (
        <p className="rounded-xl border-2 border-dashed border-steel/60 bg-white/60 px-5 py-5 text-base text-graphite">No hay atenciones próximas. Agéndalas desde una cotización.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {list.map((v) => (
            <li key={v.a.id}>
              <button type="button" onClick={() => setOpen(v.a.id)} className="press flex w-full items-start gap-4 rounded-xl border border-mist bg-white px-4 py-3 text-left hover:bg-warm">
                <span className="w-16 shrink-0"><span className="block font-display text-[1.5rem] font-extrabold leading-none">{v.time}</span><span className="mt-1 block text-[0.8125rem] font-bold uppercase text-graphite">{label(v.date)}</span></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg font-extrabold leading-tight">{v.quote ? cleanName(v.quote.customer.name) : "Cotización no disponible"}</span>
                  <span className="block truncate text-base text-graphite">{[v.quote?.vehicle?.brand && `${v.quote.vehicle.brand} ${v.quote.vehicle.model ?? ""}`.trim(), v.quote?.vehicle?.plate].filter(Boolean).join(" · ")}</span>
                  <span className="mt-1.5 block"><AttentionChip status={v.a.status} small /></span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <AttentionDetail id={open} onClose={() => setOpen(null)} />
    </section>
  );
}
