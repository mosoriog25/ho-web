"use client";

import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, CalendarBlank, CheckCircle, Phone, WhatsappLogo, XCircle } from "@phosphor-icons/react";
import { Sheet, StatusChip, btnDanger, btnOutline, btnPrimary, cleanName } from "./ui";
import { useAppointmentActions } from "./useActions";
import { bookingRules } from "@/config/booking"; // solo la zona horaria; las reglas vienen de useAdminData
import { serviceById } from "@/config/services";
import { formatDateLong, formatDayShort, nowInZone } from "@/lib/chile-time";
import { computeAvailability } from "@/lib/availability";
import { HoApiError, type Appointment } from "@/lib/data/types";
import { useAdminData } from "@/lib/data/use-admin";
import { customerKey, customerWhatsAppUrl, toTelHref } from "@/lib/phone";
import { msgHello } from "@/lib/messages";
import { formatPlate } from "@/lib/validation";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const customerId = (a: Appointment) => customerKey(a.customer.phone);
const fieldCls = "mt-2 block min-h-14 w-full rounded-md border border-gold/40 bg-navy-950 px-4 text-lg text-ivory placeholder:text-silver/80 focus:border-gold";

export default function AppointmentDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const data = useAdminData();
  const actions = useAppointmentActions();
  const [sheet, setSheet] = useState<null | "cancel" | "time" | "done">(null);
  const a = data.appointments.find((x) => x.id === id);

  if (!data.ready) return <div className="h-96 animate-pulse rounded-md bg-ivory/5 motion-reduce:animate-none" aria-busy="true" />;
  if (!a) {
    return (
      <div>
        <Link href="/admin" className="inline-flex min-h-12 items-center gap-2 text-base font-semibold text-gold-light"><ArrowLeft size={20} aria-hidden="true" /> Volver</Link>
        <h1 className="mt-4 font-display text-2xl font-bold">No encontramos esta solicitud</h1>
        <p className="mt-2 text-lg text-silver">Puede que se haya borrado. Vuelve a Hoy para ver lo vigente.</p>
      </div>
    );
  }

  const svc = serviceById(a.serviceId);
  const closed = a.status === "completada" || a.status === "cancelada";

  return (
    <div className="flex flex-col gap-6">
      <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push("/admin"))} className="press inline-flex min-h-12 items-center gap-2 self-start text-base font-semibold text-gold-light">
        <ArrowLeft size={20} aria-hidden="true" /> Volver
      </button>

      <header>
        <div className="flex flex-wrap items-center gap-3">
          <StatusChip status={a.status} />
          <span className="text-sm text-silver">Referencia {a.code}</span>
        </div>
        {a.status === "pendiente" && <p className="mt-3 text-sm font-bold uppercase tracking-[0.18em] text-gold-light">Nueva solicitud</p>}
        <h1 className="mt-2 font-display text-[2rem] font-bold leading-tight">{cleanName(a.customer.name)}</h1>
        <a href={toTelHref(a.customer.phone)} className="mt-1 inline-flex min-h-12 items-center gap-2 text-xl font-semibold text-gold-light"><Phone size={22} weight="bold" aria-hidden="true" /> {a.customer.phone}</a>
        {a.customer.email && <p className="text-base text-silver">{a.customer.email}</p>}
      </header>

      <section aria-label="Detalle" className="grid gap-5 rounded-md border border-gold/25 bg-navy-900 p-5">
        <Info k="Auto" v={`${a.vehicle.brand} ${a.vehicle.model}${a.vehicle.year ? ` ${a.vehicle.year}` : ""}`} extra={<span className="inline-block rounded border border-gold/50 px-2 py-0.5 font-display text-lg font-bold tracking-widest">{formatPlate(a.vehicle.plate)}</span>} />
        <Info k="Servicio" v={svc?.title ?? ""} />
        <Info k="Día y hora" v={`${cap(formatDateLong(a.date))}, ${a.time}`} big />
        {a.comment && <div><p className="text-sm text-silver">Comentario del cliente</p><blockquote className="mt-1 border-l-2 border-gold pl-3 text-lg italic">“{a.comment}”</blockquote></div>}
        {a.status === "completada" && (a.workDone || a.km) && (
          <div className="border-t border-gold/20 pt-4">
            <p className="text-sm text-silver">Trabajo realizado</p>
            {a.workDone && <p className="mt-1 text-lg">{a.workDone}</p>}
            {a.km && <p className="text-base text-silver">{a.km.toLocaleString("es-CL")} km</p>}
          </div>
        )}
      </section>

      {/* ------------------------------------------------ acciones según el estado */}
      <section aria-label="Acciones" className="flex flex-col gap-3">
        {a.status === "pendiente" && (
          <>
            <button type="button" className={btnPrimary} onClick={() => void actions.confirm(a)}><CheckCircle size={26} weight="bold" aria-hidden="true" /> Confirmar hora</button>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className={btnOutline} onClick={() => setSheet("time")}><CalendarBlank size={22} aria-hidden="true" /> Cambiar hora</button>
              <button type="button" className={btnDanger} onClick={() => setSheet("cancel")}><XCircle size={22} aria-hidden="true" /> Rechazar</button>
            </div>
          </>
        )}
        {a.status === "confirmada" && (
          <>
            <button type="button" className={btnPrimary} onClick={() => void actions.start(a)}>Llegó el auto</button>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className={btnOutline} onClick={() => setSheet("time")}>Cambiar hora</button>
              <button type="button" className={btnDanger} onClick={() => setSheet("cancel")}>Cancelar hora</button>
            </div>
          </>
        )}
        {a.status === "en_servicio" && (
          <button type="button" className={btnPrimary} onClick={() => setSheet("done")}><CheckCircle size={26} weight="bold" aria-hidden="true" /> Terminar trabajo</button>
        )}
        {a.status === "cancelada" && <p className="rounded-md border border-[#ffb3a8]/40 p-4 text-base text-[#ffb3a8]">Esta hora fue cancelada y ya no ocupa el horario.</p>}
        <div className="grid grid-cols-2 gap-3">
          <a href={toTelHref(a.customer.phone)} className={btnOutline}><Phone size={22} weight="bold" aria-hidden="true" /> Llamar</a>
          <a href={customerWhatsAppUrl(a.customer.phone, msgHello(a.customer.name))} target="_blank" rel="noopener noreferrer" className={btnOutline}><WhatsappLogo size={24} weight="fill" aria-hidden="true" /> WhatsApp</a>
        </div>
        {closed && <Link href={`/admin/clientes/${encodeURIComponent(customerId(a))}`} className="mt-2 flex min-h-12 items-center justify-center text-base font-semibold text-gold-light underline underline-offset-4">Ver ficha del cliente</Link>}
      </section>

      {!closed && <Link href={`/admin/clientes/${encodeURIComponent(customerId(a))}`} className="flex min-h-12 items-center justify-center text-center text-base font-semibold text-gold-light underline underline-offset-4">Ver ficha del cliente</Link>}

      <CancelSheet a={a} open={sheet === "cancel"} onClose={() => setSheet(null)} onDone={() => { setSheet(null); void actions.cancel(a); }} />
      <TimeSheet a={a} open={sheet === "time"} onClose={() => setSheet(null)} onPick={async (d, t) => { await actions.reschedule(a, d, t); setSheet(null); }} appointments={data.appointments} blocks={data.blocks} rules={data.rules} />
      <DoneSheet a={a} open={sheet === "done"} onClose={() => setSheet(null)} onDone={async (info) => { setSheet(null); await actions.complete(a, info); }} />
    </div>
  );
}


function Info({ k, v, big, extra }: { k: string; v: string; big?: boolean; extra?: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm text-silver">{k}</p>
      <p className={big ? "font-display text-2xl font-bold" : "text-xl font-semibold"}>{v}</p>
      {extra && <div className="mt-1.5">{extra}</div>}
    </div>
  );
}

function CancelSheet({ a, open, onClose, onDone }: { a: Appointment; open: boolean; onClose: () => void; onDone: () => void }) {
  const isPending = a.status === "pendiente";
  return (
    <Sheet open={open} onClose={onClose} title={isPending ? "¿Rechazar esta solicitud?" : "¿Cancelar esta hora?"}>
      <p className="text-lg text-silver">{cleanName(a.customer.name)}, {formatDateLong(a.date)} a las {a.time}. La hora quedará libre para otros clientes.</p>
      <div className="mt-5 flex flex-col gap-3">
        <button type="button" className={btnDanger + " !min-h-16 !text-lg"} onClick={onDone}>{isPending ? "Sí, rechazar" : "Sí, cancelar"}</button>
        <button type="button" className={btnOutline} onClick={onClose}>No, volver</button>
      </div>
    </Sheet>
  );
}

function TimeSheet({ a, open, onClose, onPick, appointments, blocks, rules }: { rules: import("@/lib/data/live-admin").AdminRules; a: Appointment; open: boolean; onClose: () => void; onPick: (d: string, t: string) => Promise<void>; appointments: Appointment[]; blocks: import("@/lib/data/types").TimeBlock[] }) {
  const [date, setDate] = useState<string | undefined>();
  const [time, setTime] = useState<string | undefined>();
  const [page, setPage] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const av = useMemo(
    () => (open ? computeAvailability({ rules: { ...rules, minAdvanceHours: 0 }, blocks, appointments: appointments.filter((x) => x.id !== a.id), now: nowInZone(bookingRules.timezone) }) : {}),
    [open, blocks, appointments, a.id, rules],
  );
  const days = Object.keys(av).sort();
  const active = date && days.includes(date) ? date : days[0];
  const per = 6;
  return (
    <Sheet open={open} onClose={onClose} title="Elige la nueva hora">
      {days.length === 0 ? (
        <p className="text-lg text-silver">No hay horas libres en los próximos días.</p>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <p className="text-base font-semibold">Día</p>
            <div className="flex gap-2">
              <button type="button" aria-label="Días anteriores" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="press inline-flex size-12 items-center justify-center rounded-md border border-gold/40 text-gold-light disabled:opacity-30">‹</button>
              <button type="button" aria-label="Más días" disabled={(page + 1) * per >= days.length} onClick={() => setPage((p) => p + 1)} className="press inline-flex size-12 items-center justify-center rounded-md border border-gold/40 text-gold-light disabled:opacity-30">›</button>
            </div>
          </div>
          <div role="group" aria-label="Día" className="mt-2 grid grid-cols-3 gap-2">
            {days.slice(page * per, (page + 1) * per).map((d) => {
              const f = formatDayShort(d);
              const on = active === d;
              return (
                <button key={d} type="button" aria-pressed={on} onClick={() => { setDate(d); setTime(undefined); }} className={`press flex min-h-[4.5rem] flex-col items-center justify-center rounded-md border ${on ? "border-gold bg-gold text-navy-950" : "border-gold/40"}`}>
                  <span className="text-sm font-semibold uppercase">{f.weekday}</span>
                  <span className="font-display text-xl font-bold leading-none">{f.day}</span>
                  <span className="text-sm">{f.month}</span>
                </button>
              );
            })}
          </div>
          {active && (
            <>
              <p className="mt-5 text-base font-semibold">Hora</p>
              <div role="group" aria-label="Hora" className="mt-2 grid grid-cols-3 gap-2">
                {av[active].map((t) => (
                  <button key={t} type="button" aria-pressed={time === t} onClick={() => setTime(t)} className={`press min-h-14 rounded-md border font-display text-lg font-bold ${time === t ? "border-gold bg-gold text-navy-950" : "border-gold/40"}`}>{t}</button>
                ))}
              </div>
            </>
          )}
          {err && <p role="alert" className="mt-3 text-base font-semibold text-[#ffb3a8]">{err}</p>}
          <button type="button" disabled={!active || !time} className={btnPrimary + " mt-5"} onClick={async () => { try { await onPick(active!, time!); } catch (e) { setErr(e instanceof HoApiError && e.code === "slot_taken" ? "Esa hora ya no está libre. Elige otra." : "No se pudo cambiar la hora. Revisa tu conexión e intenta de nuevo."); } }}>Cambiar a esta hora</button>
        </>
      )}
    </Sheet>
  );
}

function DoneSheet({ a, open, onClose, onDone }: { a: Appointment; open: boolean; onClose: () => void; onDone: (i: { workDone?: string; km?: number }) => Promise<void> }) {
  const [work, setWork] = useState("");
  const [km, setKm] = useState("");
  return (
    <Sheet open={open} onClose={onClose} title="Terminar trabajo">
      <p className="text-base text-silver">Esto queda en el historial de {a.vehicle.brand} {a.vehicle.model}. Puedes dejarlo en blanco.</p>
      <label htmlFor="d-work" className="mt-4 block text-base font-semibold">¿Qué se hizo? <span className="font-normal text-silver">(opcional)</span></label>
      <textarea id="d-work" name="trabajo" rows={3} value={work} onChange={(e) => setWork(e.target.value)} className={fieldCls + " py-3"} />
      <label htmlFor="d-km" className="mt-4 block text-base font-semibold">Kilometraje <span className="font-normal text-silver">(opcional)</span></label>
      <input id="d-km" name="kilometraje" inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value.replace(/\D/g, "").slice(0, 7))} placeholder="Ej: 85000" className={fieldCls} />
      <button type="button" className={btnPrimary + " mt-5"} onClick={() => void onDone({ workDone: work.trim() || undefined, km: km ? +km : undefined })}>Guardar y terminar</button>
    </Sheet>
  );
}
