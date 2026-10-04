import "server-only";
import { bookingRules } from "@/config/booking";
import { computeAvailability } from "@/lib/availability";
import { nowInZone } from "@/lib/chile-time";
import type { Availability, TimeBlock } from "@/lib/data/types";
import type { ServiceClient } from "@/lib/supabase/service";

// Disponibilidad LIVE: reglas desde la base (availability_rules + settings), bloqueos y reservas vigentes.
// Usa la misma función pura que el modo demo (computeAvailability). NO devuelve datos personales.

export class AvailabilityConfigError extends Error {}

const hhmm = (t: string) => t.slice(0, 5); // "09:00:00" -> "09:00"
const intIn = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null);

export type LiveAvailability = { availability: Availability; testRules: boolean; configured: boolean };

export async function loadLiveAvailability(db: ServiceClient, opts: { minAdvanceHours?: number } = {}): Promise<LiveAvailability> {
  const now = nowInZone(bookingRules.timezone);
  const [rulesQ, settingsQ, blocksQ, apptsQ] = await Promise.all([
    db.from("availability_rules").select("weekday, open_time, close_time, slot_minutes, capacity"),
    db.from("settings").select("key, value").in("key", ["min_advance_hours", "horizon_days", "availability_status"]),
    db.from("time_blocks").select("id, slot_date, slot_time, reason").gte("slot_date", now.date),
    db.from("appointments").select("slot_date, slot_time, status").gte("slot_date", now.date).neq("status", "cancelada"),
  ]);
  for (const q of [rulesQ, settingsQ, blocksQ, apptsQ]) if (q.error) throw q.error;

  const settings = Object.fromEntries((settingsQ.data ?? []).map((s) => [s.key as string, s.value as unknown]));
  const status = settings.availability_status as { confirmed_by_business?: boolean } | undefined;
  const testRules = status?.confirmed_by_business !== true; // salvo confirmación explícita de H&O, se consideran de prueba

  const minAdvance = intIn(settings.min_advance_hours, 0, 24 * 30);
  const horizon = intIn(settings.horizon_days, 1, 120);
  const rules = rulesQ.data ?? [];
  // Sin reglas o sin parámetros: la agenda queda CERRADA (no se inventan horarios).
  if (rules.length === 0 || minAdvance === null || horizon === null) return { availability: {}, testRules, configured: false };

  // V1: una ventana por día y bloques de la misma duración, capacidad 1.
  const weekly: Record<number, { open: string; close: string } | undefined> = {};
  const slotMinutes = rules[0].slot_minutes as number;
  for (const r of rules) {
    if (weekly[r.weekday] || r.slot_minutes !== slotMinutes || r.capacity !== 1) {
      throw new AvailabilityConfigError("Reglas de agenda no soportadas (una ventana por día, mismo largo de bloque, capacidad 1).");
    }
    weekly[r.weekday] = { open: hhmm(r.open_time), close: hhmm(r.close_time) };
  }

  const blocks: TimeBlock[] = (blocksQ.data ?? []).map((b) => ({ id: b.id, date: b.slot_date, time: b.slot_time ? hhmm(b.slot_time) : null, reason: b.reason ?? undefined }));
  const appointments = (apptsQ.data ?? []).map((a) => ({ date: a.slot_date as string, time: hhmm(a.slot_time as string), status: a.status }));

  const availability = computeAvailability({
    rules: { slotMinutes, capacityPerSlot: 1, minAdvanceHours: opts.minAdvanceHours ?? minAdvance, horizonDays: horizon, weekly },
    blocks,
    appointments,
    now,
  });
  return { availability, testRules, configured: true };
}

