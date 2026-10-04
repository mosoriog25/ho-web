"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CaretLeft, CaretRight, Lock, LockOpen } from "@phosphor-icons/react";
import { useAdmin } from "./AdminProvider";
import { EmptyState, StatusChip, btnOutline, cleanName } from "./ui";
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

  if (!data.ready) return <div className="h-96 animate-pulse rounded-md bg-ivory/5 motion-reduce:animate-none" aria-busy="true" />;

  const week = Array.from({ length: 7 }, (_, i) => addDays(date, i + 1 - isoWeekday(date)));
  const count = (d: string) => data.appointments.filter((a) => a.date === d && a.status !== "cancelada").length;
  const sched = computeDaySchedule({ rules: data.rules, blocks: data.blocks, appointments: data.appointments, date });

  const block = async (time: string | null) => {
    try {
      await adminApi.blockSlot(date, time);
    } catch {
      return toast("No se pudo bloquear. Revisa tu conexión e intenta de nuevo.");
    }
    toast(time ? `${time} bloqueada` : "Día bloqueado");
  };
  const unblock = async (id: string, label: string) => {
    try {
      await adminApi.unblock(id);
    } catch {
      return toast("No se pudo desbloquear. Revisa tu conexión e intenta de nuevo.");
    }
    toast(`${label} desbloqueada`);
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[2rem] font-bold leading-tight sm:text-4xl">Agenda</h1>

      {/* ------------------------------------------------ navegación de días */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-label="Día anterior" onClick={() => setDate(addDays(date, -1))} className="press inline-flex size-14 items-center justify-center rounded-md border border-gold/40 text-gold-light"><CaretLeft size={26} /></button>
          <div className="text-center">
            <p className="font-display text-xl font-bold">{cap(formatDateLong(date))}</p>
            {date !== today ? <button type="button" onClick={() => setDate(today)} className="press min-h-12 px-3 text-base font-bold text-gold-light underline underline-offset-4">Volver a hoy</button> : <p className="text-base text-silver">Hoy</p>}
          </div>
          <button type="button" aria-label="Día siguiente" onClick={() => setDate(addDays(date, 1))} className="press inline-flex size-14 items-center justify-center rounded-md border border-gold/40 text-gold-light"><CaretRight size={26} /></button>
        </div>
        <div className="mt-4 grid grid-cols-7 gap-1.5" role="group" aria-label="Semana">
          {week.map((d) => {
            const f = formatDayShort(d);
            const on = d === date;
            const n = count(d);
            return (
              <button key={d} type="button" aria-pressed={on} aria-label={`${formatDateLong(d)}${n ? `, ${n} autos` : ""}`} onClick={() => setDate(d)} className={`press flex min-h-[4.5rem] flex-col items-center justify-center rounded-md border px-0.5 ${on ? "border-gold bg-gold text-navy-950" : d === today ? "border-gold/70" : "border-gold/25 hover:border-gold/60"}`}>
                <span className="text-xs font-bold uppercase">{f.weekday}</span>
                <span className="font-display text-xl font-bold leading-tight">{f.day}</span>
                <span className={`mt-0.5 grid h-5 min-w-5 place-items-center rounded-full px-1 text-xs font-bold ${n ? (on ? "bg-navy-950 text-gold-light" : "bg-gold text-navy-950") : "opacity-0"}`} aria-hidden="true">{n || 0}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ------------------------------------------------ horas del día */}
      {sched.dayBlock ? (
        <div className="rounded-md border-2 border-[#ffb3a8]/50 p-5">
          <p className="flex items-center gap-2 font-display text-xl font-bold"><Lock size={24} aria-hidden="true" /> Día bloqueado</p>
          <p className="mt-1 text-base text-silver">Los clientes no pueden pedir hora este día.</p>
          <button type="button" className={btnOutline + " mt-4"} onClick={() => void unblock(sched.dayBlock!.id, "El día")}><LockOpen size={22} aria-hidden="true" /> Desbloquear día</button>
        </div>
      ) : sched.closed ? (
        <EmptyState title="Este día no hay atención" text="Los clientes no pueden pedir hora este día." />
      ) : (
        <>
          <ul className="flex flex-col gap-2.5">
            {sched.rows.map((r) => (
              <li key={r.time} className="flex items-stretch gap-3">
                <p className="w-[4.25rem] shrink-0 pt-4 text-center font-display text-xl font-bold">{r.time}</p>
                {r.state === "booked" && r.appointment && (
                  <Link href={`/admin/solicitud/${r.appointment.id}`} className="press flex min-h-[4.5rem] flex-1 items-center gap-3 rounded-md border border-gold/40 bg-navy-900 px-4 py-3 hover:bg-navy-800">
                    <span className="min-w-0 flex-1">
                      <span className="block text-lg font-bold leading-snug">{cleanName(r.appointment.customer.name)}</span>
                      <span className="block text-base text-silver">{r.appointment.vehicle.brand} {r.appointment.vehicle.model} · {serviceById(r.appointment.serviceId)?.title}</span>
                      <span className="mt-1.5 block"><StatusChip status={r.appointment.status} /></span>
                    </span>
                  </Link>
                )}
                {r.state === "free" && (
                  <div className="flex min-h-[4.5rem] min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-md border border-dashed border-gold/25 px-4 py-3">
                    <span className="text-lg text-silver">Libre</span>
                    <button type="button" onClick={() => void block(r.time)} className="press inline-flex min-h-12 items-center gap-2 rounded-md border border-gold/50 px-4 text-base font-bold hover:bg-gold hover:text-navy-950"><Lock size={18} aria-hidden="true" /> Bloquear</button>
                  </div>
                )}
                {r.state === "blocked" && r.block && (
                  <div className="flex min-h-[4.5rem] min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-md border border-[#ffb3a8]/40 bg-[#ffb3a8]/5 px-4 py-3">
                    <span className="flex items-center gap-2 text-lg font-semibold text-[#ffb3a8]"><Lock size={20} aria-hidden="true" /> Bloqueada</span>
                    <button type="button" onClick={() => void unblock(r.block!.id, r.time)} className="press inline-flex min-h-12 items-center gap-2 rounded-md border border-[#ffb3a8]/50 px-4 text-base font-bold text-[#ffb3a8] hover:bg-[#ffb3a8]/10"><LockOpen size={18} aria-hidden="true" /> Desbloquear</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => void block(null)} className="press mt-2 inline-flex min-h-14 items-center justify-center gap-2 self-start rounded-md px-4 text-base font-semibold text-silver hover:text-gold-light"><Lock size={20} aria-hidden="true" /> Bloquear todo el día</button>
        </>
      )}
    </div>
  );
}
