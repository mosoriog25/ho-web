"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { CaretLeft, CaretRight, Lock, LockOpen } from "@phosphor-icons/react";
import { useAdmin } from "./AdminProvider";
import { AssigneeTag, EmptyState, LoadingState, PageHeader, PlateChip, StatusChip, btnOutline, cleanName } from "./ui";
import { bookingRules } from "@/config/booking";
import { serviceById } from "@/config/services";
import { computeDaySchedule } from "@/lib/availability";
import { addDays, formatDateLong, formatDayShort, isoWeekday, nowInZone } from "@/lib/chile-time";
import { adminApi, useAdminData } from "@/lib/data/use-admin";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function AgendaScreen() {
  const data = useAdminData();
  const { toast } = useAdmin();
  const today = useMemo(() => nowInZone(bookingRules.timezone).date, []);
  const [date, setDate] = useState(today);
  const busy = useRef(false); // un doble toque no repite el bloqueo

  if (!data.ready) return <LoadingState />;

  const tomorrow = addDays(today, 1);
  const week = Array.from({ length: 7 }, (_, i) => addDays(date, i + 1 - isoWeekday(date)));
  const count = (d: string) => data.appointments.filter((a) => a.date === d && a.status !== "cancelada").length;
  const sched = computeDaySchedule({ rules: data.rules, blocks: data.blocks, appointments: data.appointments, date });
  const dayName = date === today ? "Hoy" : date === tomorrow ? "Mañana" : undefined;

  const block = async (time: string | null) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await adminApi.blockSlot(date, time);
    } catch {
      return toast("No se pudo bloquear. Revisa tu conexión e intenta de nuevo.");
    } finally {
      busy.current = false;
    }
    toast(time ? `${time} bloqueada` : "Día bloqueado");
  };
  const unblock = async (id: string, label: string) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await adminApi.unblock(id);
    } catch {
      return toast("No se pudo desbloquear. Revisa tu conexión e intenta de nuevo.");
    } finally {
      busy.current = false;
    }
    toast(`${label} desbloqueada`);
  };

  const quick = (d: string, label: string) => (
    <button type="button" aria-pressed={date === d} onClick={() => setDate(d)} className={`press min-h-12 rounded-full border-2 px-5 text-base font-bold ${date === d ? "border-carbon bg-carbon text-white" : "border-steel bg-white text-carbon"}`}>{label}</button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Agenda" />

      {/* ------------------------------------------------ navegación de días */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2" role="group" aria-label="Ir a">
          {quick(today, "Hoy")}
          {quick(tomorrow, "Mañana")}
        </div>
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-label="Día anterior" onClick={() => setDate(addDays(date, -1))} className="press inline-flex size-14 shrink-0 items-center justify-center rounded-lg border-2 border-steel bg-white"><CaretLeft size={26} weight="bold" /></button>
          <div className="min-w-0 text-center">
            <p className="font-display text-xl font-extrabold leading-tight">{cap(formatDateLong(date))}</p>
            {dayName && <p className="text-base font-bold text-graphite">{dayName}</p>}
          </div>
          <button type="button" aria-label="Día siguiente" onClick={() => setDate(addDays(date, 1))} className="press inline-flex size-14 shrink-0 items-center justify-center rounded-lg border-2 border-steel bg-white"><CaretRight size={26} weight="bold" /></button>
        </div>
        <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Semana">
          {week.map((d) => {
            const f = formatDayShort(d);
            const on = d === date;
            const n = count(d);
            return (
              <button key={d} type="button" aria-pressed={on} aria-label={`${formatDateLong(d)}${n ? `, ${n} autos` : ""}`} onClick={() => setDate(d)} className={`press flex min-h-[4.5rem] flex-col items-center justify-center rounded-lg border-2 px-0.5 ${on ? "border-carbon bg-carbon text-white" : d === today ? "border-carbon bg-white" : "border-mist bg-white"}`}>
                <span className="text-xs font-bold uppercase">{f.weekday}</span>
                <span className="font-display text-xl font-extrabold leading-tight">{f.day}</span>
                <span className={`mt-0.5 grid h-5 min-w-5 place-items-center rounded-full px-1 text-xs font-extrabold ${n ? "bg-orange text-carbon" : "opacity-0"}`} aria-hidden="true">{n || 0}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ------------------------------------------------ horas del día */}
      {sched.dayBlock ? (
        <div className="rounded-xl border-2 border-[#b42318] bg-white p-5">
          <p className="flex items-center gap-2 font-display text-xl font-extrabold"><Lock size={24} weight="bold" aria-hidden="true" /> Día bloqueado</p>
          <p className="mt-1 text-base text-graphite">Los clientes no pueden pedir hora este día.</p>
          <button type="button" className={btnOutline + " mt-4"} onClick={() => void unblock(sched.dayBlock!.id, "El día")}><LockOpen size={22} aria-hidden="true" /> Desbloquear día</button>
        </div>
      ) : sched.closed ? (
        <EmptyState title="Este día no hay atención" text="Los clientes no pueden pedir hora este día." />
      ) : (
        <>
          <ul className="flex flex-col gap-2.5">
            {sched.rows.map((r) => (
              <li key={r.time} className="flex items-stretch gap-3">
                <p className="w-[3.75rem] shrink-0 pt-4 font-display text-xl font-extrabold">{r.time}</p>
                {r.state === "booked" && r.appointment && (
                  <Link href={`/admin/solicitud/${r.appointment.id}`} className={`press flex min-h-[4.5rem] min-w-0 flex-1 items-center gap-3 rounded-xl border border-mist bg-white px-4 py-3 hover:bg-warm ${r.appointment.status === "pendiente" ? "border-l-[6px] border-l-orange" : ""}`}>
                    <span className="min-w-0 flex-1">
                      <span className="block text-lg font-extrabold leading-snug">{r.appointment.vehicle.brand} {r.appointment.vehicle.model}</span>
                      <span className="block text-base text-graphite">{cleanName(r.appointment.customer.name)} · {serviceById(r.appointment.serviceId)?.title}</span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-2"><StatusChip status={r.appointment.status} /><PlateChip plate={r.appointment.vehicle.plate} /><AssigneeTag a={r.appointment} /></span>
                    </span>
                  </Link>
                )}
                {r.state === "free" && (
                  <div className="flex min-h-[4.5rem] min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl border-2 border-dashed border-steel/60 px-4 py-3">
                    <span className="text-lg font-semibold text-graphite">Libre</span>
                    <button type="button" onClick={() => void block(r.time)} className="press inline-flex min-h-12 items-center gap-2 rounded-lg border-2 border-steel bg-white px-4 text-base font-bold hover:border-carbon"><Lock size={18} aria-hidden="true" /> Bloquear</button>
                  </div>
                )}
                {r.state === "blocked" && r.block && (
                  <div className="flex min-h-[4.5rem] min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl border-2 border-[#b42318] bg-white px-4 py-3">
                    <span className="flex items-center gap-2 text-lg font-extrabold text-[#b42318]"><Lock size={20} weight="bold" aria-hidden="true" /> Bloqueada</span>
                    <button type="button" onClick={() => void unblock(r.block!.id, r.time)} className="press inline-flex min-h-12 items-center gap-2 rounded-lg border-2 border-[#b42318] px-4 text-base font-bold text-[#b42318] hover:bg-[#b42318] hover:text-white"><LockOpen size={18} aria-hidden="true" /> Desbloquear</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => void block(null)} className="press mt-2 inline-flex min-h-14 items-center justify-center gap-2 self-start rounded-lg px-4 text-base font-bold text-graphite hover:text-carbon"><Lock size={20} aria-hidden="true" /> Bloquear todo el día</button>
        </>
      )}
    </div>
  );
}
