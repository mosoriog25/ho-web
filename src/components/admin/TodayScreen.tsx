"use client";

import Link from "next/link";
import { ArrowRight, CalendarBlank, CheckCircle, ClipboardText, Moon } from "@phosphor-icons/react";
import { useAdmin } from "./AdminProvider";
import { AppointmentRow, EmptyState, btnOutline, btnPrimary, cleanName } from "./ui";
import { useAppointmentActions } from "./useActions";
import { bookingRules } from "@/config/booking";
import { serviceById } from "@/config/services";
import { addDays, formatDateLong, nowInZone, parseHHMM } from "@/lib/chile-time";
import { useAdminData } from "@/lib/data/use-admin";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function TodayScreen() {
  const { user } = useAdmin();
  const data = useAdminData();
  const actions = useAppointmentActions();
  // Mientras se leen los datos locales se reserva el espacio (sin saltos de pantalla).
  const ready = data.ready;
  const now = nowInZone(bookingRules.timezone);
  const pending = data.appointments.filter((a) => a.status === "pendiente").sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const today = data.appointments.filter((a) => a.date === now.date && a.status !== "pendiente" && a.status !== "cancelada").sort((a, b) => a.time.localeCompare(b.time));
  const next = today.find((a) => a.status !== "completada" && parseHHMM(a.time) + bookingRules.slotMinutes > parseHHMM(now.time));
  const tomorrow = addDays(now.date, 1);
  const tomorrowCount = data.appointments.filter((a) => a.date === tomorrow && (a.status === "confirmada" || a.status === "en_servicio")).length;
  const newQuotes = data.quotes.filter((q) => q.status === "nueva").length;
  const hasAnything = data.appointments.length > 0 || data.quotes.length > 0;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="rise font-display text-[2rem] font-bold leading-tight sm:text-4xl">Hola, {user}.</h1>
        <p className="rise mt-1 text-lg text-silver" style={{ "--i": 1 } as React.CSSProperties}>{cap(formatDateLong(now.date))}</p>
      </div>

      {!ready && <div className="min-h-[26rem]" aria-busy="true" aria-label="Cargando…" />}

      {ready && !hasAnything && (
        <EmptyState title="Todo tranquilo" text="Cuando alguien pida una hora o una cotización, lo verás aquí. Para probar el Admin, carga ejemplos desde tu nombre arriba a la derecha." />
      )}

      {/* ------------------------------------------------ solicitudes nuevas */}
      {ready && pending.length > 0 && (
        <section aria-labelledby="nuevas" className="rise rounded-md border-2 border-gold p-4 sm:p-5" style={{ "--i": 2 } as React.CSSProperties}>
          <h2 id="nuevas" className="font-display text-2xl font-bold">
            {pending.length === 1 ? "1 solicitud nueva" : `${pending.length} solicitudes nuevas`}
          </h2>
          <p className="mt-1 text-base text-silver">Alguien pidió hora. Confírmala o ábrela para ver los detalles.</p>
          <ul className="mt-4 flex flex-col gap-4">
            {pending.map((a) => (
              <li key={a.id} className="rounded-md bg-navy-900 p-4">
                <Link href={`/admin/solicitud/${a.id}`} className="block">
                  <p className="font-display text-xl font-bold">{cap(formatDateLong(a.date))}, {a.time}</p>
                  <p className="mt-1 text-lg font-semibold">{cleanName(a.customer.name)}</p>
                  <p className="text-base text-silver">{a.vehicle.brand} {a.vehicle.model} · {serviceById(a.serviceId)?.title}</p>
                </Link>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => void actions.confirm(a)} className={btnPrimary + " !min-h-14 !text-base"}><CheckCircle size={22} weight="bold" aria-hidden="true" /> Confirmar</button>
                  <Link href={`/admin/solicitud/${a.id}`} className={btnOutline}>Ver solicitud</Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ------------------------------------------------ agenda de hoy */}
      {ready && <section aria-labelledby="hoy">
        <div className="flex items-end justify-between gap-3">
          <h2 id="hoy" className="font-display text-2xl font-bold">Hoy</h2>
          <Link href="/admin/agenda" className="press inline-flex min-h-12 items-center gap-2 text-base font-bold text-gold-light">Ver agenda <ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
        {today.length === 0 ? (
          <div className="mt-3"><EmptyState title="Hoy no tienes autos agendados" text="Si alguien pide hora para hoy y la confirmas, aparecerá aquí." /></div>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {today.map((a) => (
              <li key={a.id}>
                {next?.id === a.id && <p className="mb-1.5 text-sm font-bold uppercase tracking-[0.18em] text-gold-light">Siguiente auto</p>}
                <AppointmentRow a={a} highlight={next?.id === a.id} />
              </li>
            ))}
          </ul>
        )}
      </section>}

      {/* ------------------------------------------------ resumen corto */}
      {ready && (newQuotes > 0 || tomorrowCount > 0) && (
        <section aria-label="Resumen" className="flex flex-col gap-3">
          {newQuotes > 0 && (
            <Link href="/admin/cotizaciones" className="press flex min-h-20 items-center gap-4 rounded-md border border-gold/30 bg-navy-900 px-4 hover:bg-navy-800">
              <ClipboardText size={32} weight="light" className="text-gold" aria-hidden="true" />
              <span className="flex-1"><span className="block text-lg font-bold">{newQuotes === 1 ? "1 cotización por responder" : `${newQuotes} cotizaciones por responder`}</span><span className="block text-base text-silver">Toca para verlas</span></span>
              <ArrowRight size={22} className="text-gold" aria-hidden="true" />
            </Link>
          )}
          {tomorrowCount > 0 && (
            <Link href="/admin/agenda" className="press flex min-h-20 items-center gap-4 rounded-md border border-gold/30 bg-navy-900 px-4 hover:bg-navy-800">
              <CalendarBlank size={32} weight="light" className="text-gold" aria-hidden="true" />
              <span className="flex-1"><span className="block text-lg font-bold">Mañana: {tomorrowCount === 1 ? "1 auto" : `${tomorrowCount} autos`}</span><span className="block text-base text-silver">Ya confirmados</span></span>
              <ArrowRight size={22} className="text-gold" aria-hidden="true" />
            </Link>
          )}
        </section>
      )}

      {ready && hasAnything && pending.length === 0 && today.length === 0 && newQuotes === 0 && tomorrowCount === 0 && (
        <p className="flex items-center gap-2 text-base text-silver"><Moon size={20} aria-hidden="true" /> No hay nada pendiente por ahora.</p>
      )}
    </div>
  );
}
