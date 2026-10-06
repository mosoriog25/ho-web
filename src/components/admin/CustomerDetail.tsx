"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Car, Phone, WhatsappLogo } from "@phosphor-icons/react";
import { BackButton, EmptyState, JobCard, LoadingState, PlateChip, SectionTitle, btnOutline, card, cleanName } from "./ui";
import { serviceById } from "@/config/services";
import { bookingRules } from "@/config/booking";
import { formatDateLong, formatDayShort, nowInZone } from "@/lib/chile-time";
import { useAdminData } from "@/lib/data/use-admin";
import { customerWhatsAppUrl, toTelHref } from "@/lib/phone";
import { msgHello } from "@/lib/messages";

const shortDate = (d: string) => { const f = formatDayShort(d); return `${f.weekday} ${f.day} ${f.month}`; };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function CustomerDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const data = useAdminData();
  if (!data.ready) return <LoadingState />;
  const c = data.customers.find((x) => x.id === decodeURIComponent(id));
  const back = <BackButton onClick={() => (window.history.length > 1 ? router.back() : router.push("/admin/clientes"))} />;
  if (!c) return <div className="flex flex-col gap-4">{back}<EmptyState title="No encontramos a este cliente" /></div>;

  const today = nowInZone(bookingRules.timezone).date;
  const upcoming = c.appointments.filter((a) => a.date >= today && (a.status === "pendiente" || a.status === "confirmada" || a.status === "en_servicio")).reverse();
  const history = c.appointments.filter((a) => a.status === "completada");

  return (
    <div className="flex flex-col gap-8">
      {back}
      <header>
        <h1 className="font-display text-[2rem] font-extrabold leading-tight tracking-[-0.02em]">{cleanName(c.name)}</h1>
        <p className="mt-1 text-xl font-semibold text-graphite">{c.phone}</p>
        {c.email && <p className="text-base text-graphite">{c.email}</p>}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <a href={toTelHref(c.phone)} className={btnOutline}><Phone size={22} weight="bold" aria-hidden="true" /> Llamar</a>
          <a href={customerWhatsAppUrl(c.phone, msgHello(c.name))} target="_blank" rel="noopener noreferrer" className={btnOutline}><WhatsappLogo size={24} weight="fill" aria-hidden="true" /> WhatsApp</a>
        </div>
      </header>

      <section aria-labelledby="autos" className="flex flex-col gap-3">
        <SectionTitle id="autos">Autos</SectionTitle>
        {c.vehicles.length === 0 ? <p className="text-base text-graphite">Aún no hay autos registrados.</p> : (
          <ul className="flex flex-col gap-3">
            {c.vehicles.map((v) => (
              <li key={v.plate} className={`flex items-center gap-4 p-4 ${card}`}>
                <Car size={34} weight="light" className="shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-lg font-extrabold">{v.brand} {v.model}{v.year ? ` ${v.year}` : ""}</p>
                  <div className="mt-1"><PlateChip plate={v.plate} /></div>
                  {v.lastKm && <p className="mt-1 text-base text-graphite">Último km: {v.lastKm.toLocaleString("es-CL")}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {upcoming.length > 0 && (
        <section aria-labelledby="prox" className="flex flex-col gap-3">
          <SectionTitle id="prox" count={upcoming.length}>Próximas horas</SectionTitle>
          <ul className="flex flex-col gap-3">
            {upcoming.map((a) => <li key={a.id}><JobCard a={a} showDate={shortDate(a.date)} /></li>)}
          </ul>
        </section>
      )}

      <section aria-labelledby="hist" className="flex flex-col gap-3">
        <SectionTitle id="hist">Historial</SectionTitle>
        {history.length === 0 ? <p className="text-base text-graphite">Aún no hay trabajos terminados.</p> : (
          <ul className="flex flex-col gap-3">
            {history.map((a) => (
              <li key={a.id}>
                <Link href={`/admin/solicitud/${a.id}`} className={`press block p-4 hover:bg-warm ${card}`}>
                  <p className="text-sm font-bold uppercase tracking-[0.06em] text-graphite">{cap(formatDateLong(a.date))}</p>
                  <p className="text-lg font-extrabold">{serviceById(a.serviceId)?.title} · {a.vehicle.brand} {a.vehicle.model}</p>
                  {a.workDone && <p className="mt-1 text-base">{a.workDone}</p>}
                  {a.km && <p className="text-base text-graphite">{a.km.toLocaleString("es-CL")} km</p>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
