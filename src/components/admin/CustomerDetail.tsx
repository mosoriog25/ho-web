"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Car, Phone, WhatsappLogo } from "@phosphor-icons/react";
import { AppointmentRow, EmptyState, btnOutline, cleanName } from "./ui";
import { serviceById } from "@/config/services";
import { bookingRules } from "@/config/booking";
import { formatDateLong, formatDayShort, nowInZone } from "@/lib/chile-time";
import { useAdminData } from "@/lib/data/use-admin";
import { customerWhatsAppUrl, toTelHref } from "@/lib/phone";
import { msgHello } from "@/lib/messages";
import { formatPlate } from "@/lib/validation";

const shortDate = (d: string) => { const f = formatDayShort(d); return `${f.weekday} ${f.day} ${f.month}`; };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function CustomerDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const data = useAdminData();
  if (!data.ready) return <div className="h-96 animate-pulse rounded-md bg-ivory/5 motion-reduce:animate-none" aria-busy="true" />;
  const c = data.customers.find((x) => x.id === decodeURIComponent(id));
  const back = (
    <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push("/admin/clientes"))} className="press inline-flex min-h-12 items-center gap-2 self-start text-base font-semibold text-gold-light"><ArrowLeft size={20} aria-hidden="true" /> Volver</button>
  );
  if (!c) return <div className="flex flex-col gap-4">{back}<EmptyState title="No encontramos a este cliente" /></div>;

  const today = nowInZone(bookingRules.timezone).date;
  const upcoming = c.appointments.filter((a) => a.date >= today && (a.status === "pendiente" || a.status === "confirmada" || a.status === "en_servicio")).reverse();
  const history = c.appointments.filter((a) => a.status === "completada");

  return (
    <div className="flex flex-col gap-8">
      {back}
      <header>
        <h1 className="font-display text-[2rem] font-bold leading-tight">{cleanName(c.name)}</h1>
        <p className="mt-1 text-xl text-silver">{c.phone}</p>
        {c.email && <p className="text-base text-silver">{c.email}</p>}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <a href={toTelHref(c.phone)} className={btnOutline}><Phone size={22} weight="bold" aria-hidden="true" /> Llamar</a>
          <a href={customerWhatsAppUrl(c.phone, msgHello(c.name))} target="_blank" rel="noopener noreferrer" className={btnOutline}><WhatsappLogo size={24} weight="fill" aria-hidden="true" /> WhatsApp</a>
        </div>
      </header>

      <section aria-labelledby="autos">
        <h2 id="autos" className="font-display text-2xl font-bold">Autos</h2>
        {c.vehicles.length === 0 ? <p className="mt-2 text-base text-silver">Aún no hay autos registrados.</p> : (
          <ul className="mt-3 flex flex-col gap-3">
            {c.vehicles.map((v) => (
              <li key={v.plate} className="flex items-center gap-4 rounded-md border border-gold/25 bg-navy-900 p-4">
                <Car size={34} weight="light" className="shrink-0 text-gold" aria-hidden="true" />
                <div>
                  <p className="text-lg font-bold">{v.brand} {v.model}{v.year ? ` ${v.year}` : ""}</p>
                  <p className="font-display text-base font-bold tracking-widest text-gold-light">{formatPlate(v.plate)}</p>
                  {v.lastKm && <p className="text-base text-silver">Último km: {v.lastKm.toLocaleString("es-CL")}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {upcoming.length > 0 && (
        <section aria-labelledby="prox">
          <h2 id="prox" className="font-display text-2xl font-bold">Próximas horas</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {upcoming.map((a) => <li key={a.id}><AppointmentRow a={a} showDate={shortDate(a.date)} /></li>)}
          </ul>
        </section>
      )}

      <section aria-labelledby="hist">
        <h2 id="hist" className="font-display text-2xl font-bold">Historial</h2>
        {history.length === 0 ? <p className="mt-2 text-base text-silver">Aún no hay trabajos terminados.</p> : (
          <ul className="mt-3 flex flex-col gap-3">
            {history.map((a) => (
              <li key={a.id}>
                <Link href={`/admin/solicitud/${a.id}`} className="press block rounded-md border border-gold/25 bg-navy-900 p-4 hover:bg-navy-800">
                  <p className="text-sm text-silver">{cap(formatDateLong(a.date))}</p>
                  <p className="text-lg font-bold">{serviceById(a.serviceId)?.title} · {a.vehicle.brand} {a.vehicle.model}</p>
                  {a.workDone && <p className="mt-1 text-base">{a.workDone}</p>}
                  {a.km && <p className="text-base text-silver">{a.km.toLocaleString("es-CL")} km</p>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
