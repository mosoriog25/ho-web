// Horas de la Agenda de Atenciones. Se guardan como INSTANTES (ISO/UTC) y se muestran en America/Santiago.
// Solo lo usa el Admin. Maneja el horario de verano de Chile: una hora que no existe (salto adelante) se
// empuja a la siguiente hora válida; una hora repetida (retroceso) toma la primera ocurrencia.
import { addDays, hhmm, nowInZone, parseHHMM, toMinutes } from "./chile-time";

export const AGENDA_TZ = "America/Santiago";
export const DEFAULT_DURATION_MIN = 60;

/** Desfase (minutos) de la zona respecto de UTC en un instante dado. */
function offsetMinutes(utcMs: number, tz: string): number {
  const w = nowInZone(tz, new Date(utcMs));
  return toMinutes(w.date, w.time) - Math.floor(utcMs / 60000);
}

/** Reloj de pared de Chile (YYYY-MM-DD, HH:MM) -> instante ISO UTC. */
export function wallToIso(date: string, time: string, tz: string = AGENDA_TZ): string {
  const wall = toMinutes(date, time) * 60000; // "como si fuera UTC"
  let guess = wall - offsetMinutes(wall, tz) * 60000;
  guess = wall - offsetMinutes(guess, tz) * 60000; // segunda pasada: corrige cerca de los cambios de hora
  // Si la hora no existe (salto de verano), el reloj de pared resultante no coincide: se avanza a la hora válida.
  const back = nowInZone(tz, new Date(guess));
  if (toMinutes(back.date, back.time) !== toMinutes(date, time)) guess += 60 * 60000;
  return new Date(guess).toISOString();
}

/** Instante ISO -> reloj de pared de Chile. */
export function isoToWall(iso: string, tz: string = AGENDA_TZ): { date: string; time: string } {
  const w = nowInZone(tz, new Date(iso));
  return { date: w.date, time: w.time };
}

/** Minutos reales entre dos instantes (correcto aunque haya cambio de hora en medio). */
export const durationMinutes = (startIso: string, endIso: string) => Math.round((Date.parse(endIso) - Date.parse(startIso)) / 60000);

export const addMinutesIso = (iso: string, mins: number) => new Date(Date.parse(iso) + mins * 60000).toISOString();

/** Rango [inicio, fin) del día de Chile en instantes UTC (un día puede durar 23 o 25 h). */
export function dayRangeIso(date: string, tz: string = AGENDA_TZ): { start: string; end: string } {
  return { start: wallToIso(date, "00:00", tz), end: wallToIso(addDays(date, 1), "00:00", tz) };
}

export { addDays, hhmm, parseHHMM };

export const DURATION_OPTIONS = [30, 60, 90, 120, 180, 240, 480] as const;
export const durationLabel = (m: number) => (m < 60 ? `${m} min` : m % 60 === 0 ? `${m / 60} h` : `${Math.floor(m / 60)} h ${m % 60} min`);
