"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Camera, MagnifyingGlassPlus } from "@phosphor-icons/react";
import PhotoViewer from "./PhotoViewer";
import QuoteActions from "./QuoteActions";
import { EmptyState, cleanName, quoteLabel } from "./ui";
import { serviceById } from "@/config/services";
import { useAdminData } from "@/lib/data/use-admin";
import { customerKey } from "@/lib/phone";
import { formatPlate } from "@/lib/validation";
import Link from "next/link";

export default function QuoteDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const data = useAdminData();
  const [view, setView] = useState<number | null>(null);
  if (!data.ready) return <div className="h-96 animate-pulse rounded-md bg-ivory/5 motion-reduce:animate-none" aria-busy="true" />;
  const q = data.quotes.find((x) => x.id === id);
  const back = (
    <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push("/admin/cotizaciones"))} className="press inline-flex min-h-12 items-center gap-2 self-start text-base font-semibold text-gold-light"><ArrowLeft size={20} aria-hidden="true" /> Volver</button>
  );
  if (!q) return <div className="flex flex-col gap-4">{back}<EmptyState title="No encontramos esta cotización" /></div>;

  const svc = serviceById(q.serviceId);
  const [first, ...rest] = q.photos;

  return (
    <div className="flex flex-col gap-6">
      {back}
      <header>
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full border border-gold/50 px-3 py-1 text-sm font-bold text-gold-light">{quoteLabel[q.status]}</span>
          <span className="text-sm text-silver">Referencia {q.code}</span>
        </div>
        <h1 className="mt-3 font-display text-[2rem] font-bold leading-tight">{cleanName(q.customer.name)}</h1>
        <p className="text-xl text-gold-light">{q.customer.phone}</p>
      </header>

      {/* ------------------------------------------------ fotos: lo primero y lo más grande */}
      <section aria-labelledby="fotos">
        <h2 id="fotos" className="flex items-center gap-2 font-display text-2xl font-bold"><Camera size={26} aria-hidden="true" /> {q.photos.length ? `Fotos (${q.photos.length})` : "Fotos"}</h2>
        {q.photos.length === 0 ? (
          <p className="mt-2 rounded-md border border-dashed border-gold/30 p-4 text-base text-silver">El cliente no mandó fotos. Puedes pedírselas por WhatsApp.</p>
        ) : (
          <div className="mt-3 flex flex-col gap-2">
            <button type="button" onClick={() => setView(0)} aria-label="Ampliar foto 1" className="press group relative block overflow-hidden rounded-md border border-gold/40">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={first} alt="Foto 1" width={1280} height={960} className="aspect-[4/3] w-full object-cover" />
              <span className="absolute bottom-2 right-2 inline-flex min-h-10 items-center gap-1.5 rounded-md bg-navy-950/90 px-3 text-sm font-bold ring-1 ring-gold/60"><MagnifyingGlassPlus size={20} aria-hidden="true" /> Ampliar</span>
            </button>
            {rest.length > 0 && (
              <ul className="grid grid-cols-3 gap-2">
                {rest.map((src, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => setView(i + 1)} aria-label={`Ampliar foto ${i + 2}`} className="press block w-full overflow-hidden rounded-md border border-gold/30">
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

      <section aria-label="Detalle" className="grid gap-5 rounded-md border border-gold/25 bg-navy-900 p-5">
        <div><p className="text-sm text-silver">Servicio</p><p className="text-xl font-semibold">{svc?.title}</p></div>
        {(q.vehicle?.brand || q.vehicle?.plate) && (
          <div>
            <p className="text-sm text-silver">Auto</p>
            <p className="text-xl font-semibold">{q.vehicle?.brand} {q.vehicle?.model}</p>
            {q.vehicle?.plate && <span className="mt-1.5 inline-block rounded border border-gold/50 px-2 py-0.5 font-display text-lg font-bold tracking-widest">{formatPlate(q.vehicle.plate)}</span>}
          </div>
        )}
        <div><p className="text-sm text-silver">Lo que cuenta el cliente</p><p className="mt-1 whitespace-pre-line text-lg">{q.description}</p></div>
        <div><p className="text-sm text-silver">Recibida</p><p className="text-lg font-semibold">{new Date(q.createdAt).toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p></div>
      </section>

      <QuoteActions q={q} />
      <Link href={`/admin/clientes/${encodeURIComponent(customerKey(q.customer.phone))}`} className="flex min-h-12 items-center justify-center text-center text-base font-semibold text-gold-light underline underline-offset-4">Ver ficha del cliente</Link>

      <PhotoViewer photos={q.photos} index={view} onIndex={setView} onClose={() => setView(null)} label="Fotos de la cotización" />
    </div>
  );
}
