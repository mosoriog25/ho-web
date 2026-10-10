"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Camera, MagnifyingGlassPlus } from "@phosphor-icons/react";
import PhotoViewer from "./PhotoViewer";
import QuoteActions from "./QuoteActions";
import { BackButton, EmptyState, LoadingState, PlateChip, QuoteChip, SectionTitle, TrackingLines, btnOutline, cleanName, linkText } from "./ui";
import { formatClp, serviceTitle, sourceLabel } from "@/lib/manual-quote";
import { useAdminData } from "@/lib/data/use-admin";
import { customerKey } from "@/lib/phone";

export default function QuoteDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const data = useAdminData();
  const [view, setView] = useState<number | null>(null);
  if (!data.ready) return <LoadingState />;
  const q = data.quotes.find((x) => x.id === id);
  const back = <BackButton onClick={() => (window.history.length > 1 ? router.back() : router.push("/admin/cotizaciones"))} />;
  if (!q) return <div className="flex flex-col gap-4">{back}<EmptyState title="No encontramos esta cotización" /></div>;

  const who = (id?: string) => (id ? data.team.find((m) => m.id === id)?.name : undefined);
  const manual = q.source !== "web";
  const [first, ...rest] = q.photos;
  const k = "text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-graphite";

  return (
    <div className="flex flex-col gap-6">
      {back}
      <header>
        <div className="flex flex-wrap items-center gap-3">
          <QuoteChip status={q.status} />
          <span className="text-sm text-graphite">Referencia {q.code}</span>
          <span className="rounded-full border border-steel px-2.5 py-0.5 text-[0.75rem] font-bold uppercase tracking-[0.06em] text-graphite">{manual ? `Manual · ${sourceLabel(q.source)}` : "Web"}</span>
        </div>
        <h1 className="mt-3 font-display text-[2rem] font-extrabold leading-tight tracking-[-0.02em]">{cleanName(q.customer.name)}</h1>
        <p className="text-xl font-semibold text-graphite">{q.customer.phone}</p>
        <TrackingLines q={q} className="mt-2" />
      </header>

      {/* ------------------------------------------------ fotos: lo primero y lo más grande */}
      <section aria-labelledby="fotos" className="flex flex-col gap-3">
        <SectionTitle id="fotos">{q.photos.length ? `Fotos (${q.photos.length})` : "Fotos"}</SectionTitle>
        {q.photos.length === 0 ? (
          <p className="flex items-center gap-2 rounded-xl border-2 border-dashed border-steel/60 bg-white/60 p-4 text-base text-graphite"><Camera size={22} aria-hidden="true" className="shrink-0" /> {manual ? "Esta cotización no tiene fotos." : "El cliente no mandó fotos. Puedes pedírselas por WhatsApp."}</p>
        ) : (
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => setView(0)} aria-label="Ampliar foto 1" className="press group relative block overflow-hidden rounded-xl border border-mist">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={first} alt="Foto 1" width={1280} height={960} className="aspect-[4/3] w-full object-cover" />
              <span className="absolute bottom-2 right-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-carbon px-3 text-sm font-bold text-white"><MagnifyingGlassPlus size={20} aria-hidden="true" /> Ampliar</span>
            </button>
            {rest.length > 0 && (
              <ul className="grid grid-cols-3 gap-2">
                {rest.map((src, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => setView(i + 1)} aria-label={`Ampliar foto ${i + 2}`} className="press block w-full overflow-hidden rounded-lg border border-mist">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt={`Foto ${i + 2}`} width={320} height={320} className="aspect-square w-full object-cover" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <section aria-label="Detalle" className="grid gap-5 rounded-xl border border-mist bg-white p-5">
        <div><p className={k}>Servicio</p><p className="text-xl font-semibold">{serviceTitle(q.serviceId)}</p></div>
        {(q.vehicle?.brand || q.vehicle?.plate) ? (
          <div>
            <p className={k}>Auto</p>
            <p className="text-xl font-semibold">{q.vehicle?.brand} {q.vehicle?.model}{q.vehicle?.year ? ` · ${q.vehicle.year}` : ""}</p>
            {q.vehicle?.plate && <div className="mt-1.5"><PlateChip plate={q.vehicle.plate} /></div>}
          </div>
        ) : manual ? <div><p className={k}>Auto</p><p className="text-lg text-graphite">Sin datos del auto todavía.</p></div> : null}
        <div><p className={k}>Lo que cuenta el cliente</p>{q.description ? <p className="mt-1 whitespace-pre-line text-lg">{q.description}</p> : <p className="mt-1 text-lg text-graphite">Sin descripción todavía.</p>}</div>
        {q.estimatedAmount !== undefined && <div><p className={k}>Monto estimado</p><p className="text-xl font-semibold">{formatClp(q.estimatedAmount)}</p></div>}
        {who(q.assignedTo) && <div><p className={k}>Responsable</p><p className="text-xl font-semibold">{who(q.assignedTo)}</p></div>}
        {manual && <div><p className={k}>Registrada por</p><p className="text-xl font-semibold">{who(q.createdBy) ?? "Equipo H&O"} · {sourceLabel(q.source)}</p></div>}
        {q.internalNote && <div><p className={k}>Notas internas</p><p className="mt-1 whitespace-pre-line text-lg">{q.internalNote}</p></div>}
        <div><p className={k}>Recibida</p><p className="text-lg font-semibold">{new Date(q.createdAt).toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p></div>
      </section>

      <QuoteActions q={q} />
      <Link href={`/admin/cotizaciones/${q.id}/presupuesto`} className={btnOutline}>Hacer presupuesto PDF</Link>
      <Link href={`/admin/cotizaciones/${q.id}/editar`} className={btnOutline}>Completar o corregir datos</Link>
      <Link href={`/admin/clientes/${encodeURIComponent(customerKey(q.customer.phone))}`} className={linkText}>Ver ficha del cliente</Link>

      <PhotoViewer photos={q.photos} index={view} onIndex={setView} onClose={() => setView(null)} label="Fotos de la cotización" />
    </div>
  );
}
