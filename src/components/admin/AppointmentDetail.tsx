"use client";

import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { CheckCircle, Phone, Wrench, WhatsappLogo } from "@phosphor-icons/react";
import { BackButton, ConfirmDialog, Info, LoadingState, PlateChip, Sheet, StatusChip, btnDanger, btnOutline, btnPrimary, cleanName, fieldCls, linkText } from "./ui";
import { useAppointmentActions } from "./useActions";
import { bookingRules } from "@/config/booking"; // solo la zona horaria; las reglas vienen de useAdminData
import { serviceById } from "@/config/services";
import { formatDateLong, formatDayShort, nowInZone } from "@/lib/chile-time";
import { computeAvailability } from "@/lib/availability";
import { HoApiError, type Appointment } from "@/lib/data/types";
import { useAdminData } from "@/lib/data/use-admin";
import { customerKey, customerWhatsAppUrl, toTelHref } from "@/lib/phone";
import { msgHello } from "@/lib/messages";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const customerId = (a: Appointment) => customerKey(a.customer.phone);

export default function AppointmentDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const data = useAdminData();
  const actions = useAppointmentActions();
  const [sheet, setSheet] = useState<null | "cancel" | "time" | "done">(null);
  const a = data.appointments.find((x) => x.id === id);

  if (!data.ready) return <LoadingState />;
  if (!a) {
    return (
      <div className="flex flex-col gap-4">
        <BackButton href="/admin" />
        <h1 className="font-display text-2xl font-extrabold">No encontramos esta solicitud</h1>
        <p className="text-lg text-graphite">Puede que se haya borrado. Vuelve a Hoy para ver lo vigente.</p>
      </div>
    );
  }

  const svc = serviceById(a.serviceId);
  const closed = a.status === "completada" || a.status === "cancelada";
  const back = <BackButton onClick={() => (window.history.length > 1 ? router.back() : router.push("/admin"))} />;
  const wa = customerWhatsAppUrl(a.customer.phone, msgHello(a.customer.name));
  const ficha = `/admin/clientes/${encodeURIComponent(customerId(a))}`;

  return (
    <div className="flex flex-col gap-6">
      {back}

      <header>
        <div className="flex flex-wrap items-center gap-3">
          <StatusChip status={a.status} />
          <span className="text-sm text-graphite">Referencia {a.code}</span>
        </div>
        <h1 className="mt-3 font-display text-[2rem] font-extrabold leading-[1.05] tracking-[-0.02em]">{a.vehicle.brand} {a.vehicle.model}</h1>
        <div className="mt-2"><PlateChip plate={a.vehicle.plate} /></div>
        <p className="mt-3 font-display text-2xl font-extrabold">{cap(formatDateLong(a.date))}, {a.time}</p>
      </header>

      {/* ------------------------------------------------ acción lógica siguiente, según el estado */}
      <section aria-label="Acciones" className="flex flex-col gap-3">
        {a.status === "pendiente" && (
          <>
            <button type="button" className={btnPrimary} onClick={() => void actions.confirm(a)}><CheckCircle size={26} weight="bold" aria-hidden="true" /> Confirmar hora</button>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className={btnOutline} onClick={() => setSheet("time")}>Cambiar hora</button>
              <button type="button" className={btnDanger} onClick={() => setSheet("cancel")}>Rechazar</button>
            </div>
          </>
        )}
        {a.status === "confirmada" && (
          <>
            <button type="button" className={btnPrimary} onClick={() => void actions.start(a)}><Wrench size={26} weight="bold" aria-hidden="true" /> Llegó el auto: pasar a En taller</button>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className={btnOutline} onClick={() => setSheet("time")}>Cambiar hora</button>
              <button type="button" className={btnDanger} onClick={() => setSheet("cancel")}>Cancelar hora</button>
            </div>
          </>
        )}
        {a.status === "en_servicio" && (
          <button type="button" className={btnPrimary} onClick={() => setSheet("done")}><CheckCircle size={26} weight="bold" aria-hidden="true" /> Terminar trabajo</button>
        )}
        {a.status === "cancelada" && <p className="rounded-xl border-2 border-dashed border-[#b42318] bg-white p-4 text-base font-semibold text-[#b42318]">Esta hora fue cancelada y ya no ocupa el horario.</p>}
        <div className="grid grid-cols-2 gap-3">
          <a href={toTelHref(a.customer.phone)} className={btnOutline}><Phone size={22} weight="bold" aria-hidden="true" /> Llamar</a>
          <a href={wa} target="_blank" rel="noopener noreferrer" className={btnOutline}><WhatsappLogo size={24} weight="fill" aria-hidden="true" /> WhatsApp</a>
        </div>
      </section>

      {data.team.length > 0 && (
        <section aria-labelledby="resp" className="rounded-xl border border-mist bg-white p-5">
          <h2 id="resp" className="text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-graphite">Responsable</h2>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Quién está a cargo">
            {data.team.map((m) => (
              <button key={m.id} type="button" aria-pressed={a.assignedTo === m.id} onClick={() => void actions.assign(a, m.id)} className={`press min-h-12 rounded-full border-2 px-5 text-base font-extrabold ${a.assignedTo === m.id ? "border-carbon bg-carbon text-white" : "border-steel bg-white text-carbon"}`}>{m.name}</button>
            ))}
            {a.assignedTo && <button type="button" onClick={() => void actions.assign(a, null)} className="press min-h-12 rounded-full px-4 text-base font-bold text-graphite underline underline-offset-4">Quitar</button>}
          </div>
          {!a.assignedTo && <p className="mt-2 text-base text-graphite">Nadie a cargo todavía. Toca un nombre para asignar.</p>}
        </section>
      )}

      <section aria-label="Detalle" className="grid gap-5 rounded-xl border border-mist bg-white p-5">
        <Info k="Cliente" v={cleanName(a.customer.name)} extra={<a href={toTelHref(a.customer.phone)} className="inline-flex min-h-11 items-center text-lg font-bold text-graphite underline decoration-orange decoration-2 underline-offset-4">{a.customer.phone}</a>} />
        {a.customer.email && <Info k="Correo" v={a.customer.email} />}
        <Info k="Vehículo" v={`${a.vehicle.brand} ${a.vehicle.model}${a.vehicle.year ? ` ${a.vehicle.year}` : ""}`} />
        <Info k="Servicio" v={svc?.title ?? ""} />
        <Info k="Día y hora" v={`${cap(formatDateLong(a.date))}, ${a.time}`} />
        {a.comment && <div><p className="text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-graphite">Notas del cliente</p><blockquote className="mt-1 border-l-4 border-orange pl-3 text-lg">{a.comment}</blockquote></div>}
        {a.status === "completada" && (a.workDone || a.km) && (
          <div className="border-t border-mist pt-4">
            <p className="text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-graphite">Trabajo realizado</p>
            {a.workDone && <p className="mt-1 text-lg">{a.workDone}</p>}
            {a.km && <p className="text-base text-graphite">{a.km.toLocaleString("es-CL")} km</p>}
          </div>
        )}
      </section>

      <Link href={ficha} className={linkText}>Ver ficha del cliente</Link>

      <ConfirmDialog
        open={sheet === "cancel"}
        onClose={() => setSheet(null)}
        title={a.status === "pendiente" ? "¿Rechazar esta solicitud?" : "¿Cancelar esta hora?"}
        text={`${cleanName(a.customer.name)}, ${formatDateLong(a.date)} a las ${a.time}. La hora quedará libre para otros clientes.`}
        confirmLabel={a.status === "pendiente" ? "Sí, rechazar" : "Sí, cancelar"}
        onConfirm={async () => { if (await actions.cancel(a)) setSheet(null); }}
      />
      <TimeSheet a={a} open={sheet === "time"} onClose={() => setSheet(null)} onPick={async (d, t) => { await actions.reschedule(a, d, t); setSheet(null); }} appointments={data.appointments} blocks={data.blocks} rules={data.rules} />
      <DoneSheet a={a} open={sheet === "done"} onClose={() => setSheet(null)} onDone={async (info) => { if (await actions.complete(a, info)) setSheet(null); }} />
    </div>
  );
}

function TimeSheet({ a, open, onClose, onPick, appointments, blocks, rules }: { rules: import("@/lib/data/live-admin").AdminRules; a: Appointment; open: boolean; onClose: () => void; onPick: (d: string, t: string) => Promise<void>; appointments: Appointment[]; blocks: import("@/lib/data/types").TimeBlock[] }) {
  const [date, setDate] = useState<string | undefined>();
  const [time, setTime] = useState<string | undefined>();
  const [page, setPage] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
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
        <p className="text-lg text-graphite">No hay horas libres en los próximos días.</p>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <p className="text-base font-semibold">Día</p>
            <div className="flex gap-2">
              <button type="button" aria-label="Días anteriores" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="press inline-flex size-12 items-center justify-center rounded-lg border border-steel text-carbon disabled:opacity-30">‹</button>
              <button type="button" aria-label="Más días" disabled={(page + 1) * per >= days.length} onClick={() => setPage((p) => p + 1)} className="press inline-flex size-12 items-center justify-center rounded-lg border border-steel text-carbon disabled:opacity-30">›</button>
            </div>
          </div>
          <div role="group" aria-label="Día" className="mt-2 grid grid-cols-3 gap-2">
            {days.slice(page * per, (page + 1) * per).map((d) => {
              const f = formatDayShort(d);
              const on = active === d;
              return (
                <button key={d} type="button" aria-pressed={on} onClick={() => { setDate(d); setTime(undefined); }} className={`press flex min-h-[4.5rem] flex-col items-center justify-center rounded-lg border ${on ? "border-carbon bg-carbon text-white" : "border-steel"}`}>
                  <span className="text-sm font-semibold uppercase">{f.weekday}</span>
                  <span className="font-display text-xl font-extrabold leading-none">{f.day}</span>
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
                  <button key={t} type="button" aria-pressed={time === t} onClick={() => setTime(t)} className={`press min-h-14 rounded-lg border font-display text-lg font-bold ${time === t ? "border-carbon bg-carbon text-white" : "border-steel"}`}>{t}</button>
                ))}
              </div>
            </>
          )}
          {err && <p role="alert" className="mt-3 text-base font-semibold text-[#b42318]">{err}</p>}
          <button type="button" disabled={!active || !time || busy} className={btnPrimary + " mt-5"} onClick={async () => { setBusy(true); setErr(null); try { await onPick(active!, time!); } catch (e) { setErr(e instanceof HoApiError && e.code === "slot_taken" ? "Esa hora ya no está libre. Elige otra." : "No se pudo cambiar la hora. Revisa tu conexión e intenta de nuevo."); } finally { setBusy(false); } }}>{busy ? "Guardando…" : "Cambiar a esta hora"}</button>
        </>
      )}
    </Sheet>
  );
}

function DoneSheet({ a, open, onClose, onDone }: { a: Appointment; open: boolean; onClose: () => void; onDone: (i: { workDone?: string; km?: number }) => Promise<void> }) {
  const [work, setWork] = useState("");
  const [km, setKm] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} onClose={onClose} title="Terminar trabajo">
      <p className="text-base text-graphite">Esto queda en el historial de {a.vehicle.brand} {a.vehicle.model}. Puedes dejarlo en blanco.</p>
      <label htmlFor="d-work" className="mt-4 block text-base font-semibold">¿Qué se hizo? <span className="font-normal text-graphite">(opcional)</span></label>
      <textarea id="d-work" name="trabajo" rows={3} value={work} onChange={(e) => setWork(e.target.value)} className={fieldCls + " py-3"} />
      <label htmlFor="d-km" className="mt-4 block text-base font-semibold">Kilometraje <span className="font-normal text-graphite">(opcional)</span></label>
      <input id="d-km" name="kilometraje" inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value.replace(/\D/g, "").slice(0, 7))} placeholder="Ej: 85000" className={fieldCls} />
      <button type="button" disabled={busy} className={btnPrimary + " mt-5"} onClick={async () => { setBusy(true); try { await onDone({ workDone: work.trim() || undefined, km: km ? +km : undefined }); } finally { setBusy(false); } }}>{busy ? "Guardando…" : "Guardar y terminar"}</button>
    </Sheet>
  );
}
