import type { BookingRules } from "@/config/booking";
import { addDays, hhmm, isoWeekday, parseHHMM, toMinutes, type ChileNow } from "./chile-time";
import type { Appointment, Availability, DaySchedule, DaySlotRow, TimeBlock } from "./data/types";

type Occupying = Pick<Appointment, "date" | "time" | "status">;

/**
 * Calcula las horas libres. Lógica pura y compartida: la usará igual el servidor en producción.
 *  - respeta días/horarios de las reglas, bloques de duración fija y capacidad por bloque
 *  - descarta horas bloqueadas (hora o día completo)
 *  - descarta horas con reservas vigentes (todo estado salvo "cancelada")
 *  - respeta la anticipación mínima y el horizonte máximo
 */
export function computeAvailability(args: {
  rules: Pick<BookingRules, "slotMinutes" | "capacityPerSlot" | "minAdvanceHours" | "horizonDays" | "weekly">;
  blocks: TimeBlock[];
  appointments: Occupying[];
  now: ChileNow;
}): Availability {
  const { rules, blocks, appointments, now } = args;
  const out: Availability = {};
  const earliest = now.minutes + rules.minAdvanceHours * 60;

  for (let i = 0; i <= rules.horizonDays; i++) {
    const date = addDays(now.date, i);
    const day = rules.weekly[isoWeekday(date)];
    if (!day) continue;
    if (blocks.some((b) => b.date === date && b.time === null)) continue;

    const open = parseHHMM(day.open);
    const close = parseHHMM(day.close);
    const free: string[] = [];
    for (let t = open; t + rules.slotMinutes <= close; t += rules.slotMinutes) {
      const time = hhmm(t);
      if (toMinutes(date, time) < earliest) continue;
      if (blocks.some((b) => b.date === date && b.time === time)) continue;
      const used = appointments.filter((a) => a.date === date && a.time === time && a.status !== "cancelada").length;
      if (used >= rules.capacityPerSlot) continue;
      free.push(time);
    }
    if (free.length) out[date] = free;
  }
  return out;
}

/** Vista de un día completo para la agenda del Admin: todas las horas y su estado. */
export function computeDaySchedule(args: {
  rules: Pick<BookingRules, "slotMinutes" | "weekly">;
  blocks: TimeBlock[];
  appointments: Appointment[];
  date: string;
}): DaySchedule {
  const { rules, blocks, appointments, date } = args;
  const day = rules.weekly[isoWeekday(date)];
  const dayBlock = blocks.find((b) => b.date === date && b.time === null);
  const live = appointments.filter((a) => a.date === date && a.status !== "cancelada");
  const times = new Set<string>();
  if (day) {
    const open = parseHHMM(day.open);
    const close = parseHHMM(day.close);
    for (let t = open; t + rules.slotMinutes <= close; t += rules.slotMinutes) times.add(hhmm(t));
  }
  live.forEach((a) => times.add(a.time)); // una reserva fuera de reglas igual se muestra
  const rows: DaySlotRow[] = [...times].sort().map((time) => {
    const appointment = live.find((a) => a.time === time);
    if (appointment) return { time, state: "booked", appointment };
    const block = blocks.find((b) => b.date === date && b.time === time);
    if (block) return { time, state: "blocked", block };
    return { time, state: "free" };
  });
  return { date, closed: !day && rows.length === 0, dayBlock, rows };
}
