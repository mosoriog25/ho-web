"use client";

import Link from "next/link";
import { ArrowRight, CalendarBlank, CheckCircle, ClipboardText, FilePdf, WhatsappLogo } from "@phosphor-icons/react";
import { useAdmin } from "./AdminProvider";
import { EmptyState, JobCard, LoadingState, PageHeader, SectionTitle, btnOutline, btnPrimary, card } from "./ui";
import MyTasksCard from "./MyTasksCard";
import UpcomingAttentions from "./UpcomingAttentions";
import { useAppointmentActions } from "./useActions";
import { bookingRules } from "@/config/booking";
import { addDays, formatDateLong, formatDayShort, nowInZone, parseHHMM } from "@/lib/chile-time";
import { useAdminData } from "@/lib/data/use-admin";
import type { Appointment } from "@/lib/data/types";
import { msgHello } from "@/lib/messages";
import { customerWhatsAppUrl } from "@/lib/phone";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const greeting = (time: string) => { const h = Number(time.slice(0, 2)); return h < 12 ? "Buenos días" : h < 20 ? "Buenas tardes" : "Buenas noches"; };

/** Un número grande con su etiqueta. */
function Stat({ n, label, hot }: { n: number; label: string; hot?: boolean }) {
  return (
    <div className={`min-w-0 rounded-2xl px-3 py-2.5 ${hot && n > 0 ? "bg-orange text-carbon" : "admin-card"}`}>
      <p className="font-display text-[1.75rem] font-extrabold leading-none tracking-[-0.03em]">{n}</p>
      <p className="mt-1 text-[0.6875rem] font-bold uppercase leading-tight tracking-[0.02em] [hyphens:auto] min-[400px]:text-[0.75rem]">{label}</p>
    </div>
  );
}

function WhatsAppLink({ a, className }: { a: Appointment; className: string }) {
  return (
    <a href={customerWhatsAppUrl(a.customer.phone, msgHello(a.customer.name))} target="_blank" rel="noopener noreferrer" className={className}>
      <WhatsappLogo size={22} weight="fill" aria-hidden="true" /> WhatsApp
    </a>
  );
}

export default function TodayScreen() {
  const { user } = useAdmin();
  const data = useAdminData();
  const actions = useAppointmentActions();
  const ready = data.ready;
  const now = nowInZone(bookingRules.timezone);
  const pending = data.appointments.filter((a) => a.status === "pendiente").sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const today = data.appointments.filter((a) => a.date === now.date && a.status !== "pendiente" && a.status !== "cancelada").sort((a, b) => a.time.localeCompare(b.time));
  const next = today.find((a) => a.status !== "completada" && parseHHMM(a.time) + data.rules.slotMinutes > parseHHMM(now.time));
  const tomorrow = addDays(now.date, 1);
  const tomorrowCount = data.appointments.filter((a) => a.date === tomorrow && (a.status === "confirmada" || a.status === "en_servicio")).length;
  const newQuotes = data.quotes.filter((q) => q.status === "nueva").length;
  const confirmedToday = today.filter((a) => a.status === "confirmada").length;
  const inShop = data.appointments.filter((a) => a.status === "en_servicio").length;
  const hasAnything = data.appointments.length > 0 || data.quotes.length > 0;
  const shortDate = (d: string) => (d === now.date ? undefined : d === tomorrow ? "Mañana" : (() => { const f = formatDayShort(d); return `${f.weekday} ${f.day}`; })());

  return (
    <div className="flex flex-col gap-5">
      <PageHeader kicker={`${greeting(now.time)} · ${cap(formatDateLong(now.date))}`} title={user} />

      {!ready && <LoadingState className="h-[26rem]" />}

      {ready && (
        <div className="admin-in grid grid-cols-3 gap-2" role="group" aria-label="Resumen del día">
          <Stat n={pending.length} label="Por confirmar" hot />
          <Stat n={confirmedToday} label="Para hoy" />
          <Stat n={inShop} label="En taller" />
        </div>
      )}

      {ready && !hasAnything && (
        <EmptyState title="Todo tranquilo" text="Cuando alguien pida una hora o una cotización, lo verás aquí. Para probar el Admin, toca tu nombre arriba a la derecha y carga ejemplos." />
      )}

      {/* acción rápida */}
      <Link href="/admin/presupuesto" className="press on-dark flex min-h-[4.25rem] items-center gap-3 rounded-2xl bg-carbon px-3.5 py-3 text-white shadow-[0_8px_20px_-10px_rgb(17_19_21/0.6)] hover:bg-graphite">
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10"><FilePdf size={24} weight="fill" className="text-orange" /></span>
        <span className="min-w-0 flex-1"><span className="block text-[1.0625rem] font-extrabold leading-tight">Crear presupuesto PDF</span><span className="mt-0.5 block text-sm leading-tight text-white/65">Sin crear cotización</span></span>
        <ArrowRight size={20} weight="bold" aria-hidden="true" className="shrink-0 text-white/70" />
      </Link>

      {/* ------------------------------------------------ por confirmar: lo primero que hay que resolver */}
      {ready && pending.length > 0 && (
        <section aria-labelledby="por-confirmar" className="admin-in flex flex-col gap-3">
          <SectionTitle id="por-confirmar" attention count={pending.length}>Por confirmar</SectionTitle>
          <ul className="flex flex-col gap-3">
            {pending.map((a) => (
              <li key={a.id}>
                <JobCard
                  a={a}
                  showDate={shortDate(a.date) ?? "Hoy"}
                  actions={
                    <div className="grid grid-cols-2 gap-3">
                      <button type="button" onClick={() => void actions.confirm(a)} className={btnPrimary + " !min-h-14 !text-base"}><CheckCircle size={22} weight="bold" aria-hidden="true" /> Confirmar</button>
                      <WhatsAppLink a={a} className={btnOutline} />
                    </div>
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ------------------------------------------------ agenda de hoy */}
      {ready && (
        <section aria-labelledby="hoy" className="admin-in flex flex-col gap-3">
          <SectionTitle id="hoy" count={today.length} right={<Link href="/admin/agenda" className="press inline-flex min-h-12 shrink-0 items-center gap-1.5 whitespace-nowrap text-base font-bold underline decoration-orange decoration-2 underline-offset-4">Ver agenda <ArrowRight size={18} weight="bold" aria-hidden="true" /></Link>}>Hoy</SectionTitle>
          {today.length === 0 ? (
            <EmptyState title="Hoy no hay autos agendados" text="Si alguien pide hora para hoy y la confirmas, aparecerá aquí." />
          ) : (
            <ul className="flex flex-col gap-3">
              {today.map((a) => (
                <li key={a.id}>
                  {next?.id === a.id && <p className="mb-1.5 text-[0.8125rem] font-extrabold uppercase tracking-[0.18em]">Siguiente auto</p>}
                  <JobCard
                    a={a}
                    highlight={next?.id === a.id}
                    actions={a.status === "completada" ? undefined : (
                      <div className="grid grid-cols-2 gap-3">
                        <Link href={`/admin/solicitud/${a.id}`} className={btnOutline + " !min-h-12"}>Ver solicitud</Link>
                        <WhatsAppLink a={a} className={btnOutline + " !min-h-12"} />
                      </div>
                    )}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {ready && <UpcomingAttentions />}
      {ready && <MyTasksCard />}

      {/* ------------------------------------------------ otros avisos */}
      {ready && (newQuotes > 0 || tomorrowCount > 0) && (
        <section aria-label="Más avisos" className="admin-in flex flex-col gap-3">
          {newQuotes > 0 && (
            <Link href="/admin/cotizaciones" className={`press flex min-h-20 items-center gap-4 border-l-[6px] border-l-orange px-4 hover:bg-warm ${card}`}>
              <ClipboardText size={30} weight="fill" aria-hidden="true" />
              <span className="flex-1"><span className="block text-lg font-extrabold">{newQuotes === 1 ? "1 cotización nueva" : `${newQuotes} cotizaciones nuevas`}</span><span className="block text-base text-graphite">Falta responderlas</span></span>
              <ArrowRight size={22} weight="bold" aria-hidden="true" />
            </Link>
          )}
          {tomorrowCount > 0 && (
            <Link href="/admin/agenda" className={`press flex min-h-20 items-center gap-4 px-4 hover:bg-warm ${card}`}>
              <CalendarBlank size={30} aria-hidden="true" />
              <span className="flex-1"><span className="block text-lg font-extrabold">Mañana: {tomorrowCount === 1 ? "1 auto" : `${tomorrowCount} autos`}</span><span className="block text-base text-graphite">Ya confirmados</span></span>
              <ArrowRight size={22} weight="bold" aria-hidden="true" />
            </Link>
          )}
        </section>
      )}

      {ready && hasAnything && pending.length === 0 && today.length === 0 && newQuotes === 0 && tomorrowCount === 0 && (
        <p className="flex items-center gap-2 text-base text-graphite"><CheckCircle size={20} weight="fill" aria-hidden="true" /> No hay nada pendiente por ahora.</p>
      )}
    </div>
  );
}
