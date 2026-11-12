// Lógica pura de la Agenda de Atenciones (solo Admin). Sin React ni red: se prueba con `npm run qa -- attentions`.
import { serviceById } from "@/config/services";
import { addDays, isoWeekday } from "./chile-time";
import { durationMinutes, isoToWall, parseHHMM } from "./attention-time";
import type { Attention, AttentionStatus, Quote } from "./data/types";

export const ATTENTION_STATUSES: AttentionStatus[] = ["pendiente", "confirmada", "en_proceso", "finalizada", "cancelada"];
export const attentionLabel: Record<AttentionStatus, string> = { pendiente: "Pendiente", confirmada: "Confirmada", en_proceso: "En proceso", finalizada: "Finalizada", cancelada: "Cancelada" };
/** Vigente = todavía requiere al taller (no terminada ni cancelada). */
export const isLive = (s: AttentionStatus) => s === "pendiente" || s === "confirmada" || s === "en_proceso";
export const isCancelled = (s: AttentionStatus) => s === "cancelada";

export type AttentionView = {
  a: Attention;
  quote?: Quote; // undefined si la cotización aún no cargó o ya no existe
  date: string; // YYYY-MM-DD (Chile)
  time: string; // HH:MM inicio (Chile)
  endTime: string; // HH:MM término (Chile)
  startMin: number; // minutos desde 00:00 de `date`
  endMin: number; // recortado a 1440 (una atención no se parte en dos días)
  durationMin: number;
};

export function toView(a: Attention, quotes: Quote[]): AttentionView {
  const s = isoToWall(a.startAt);
  const e = isoToWall(a.endAt);
  const startMin = parseHHMM(s.time);
  const durationMin = durationMinutes(a.startAt, a.endAt);
  return {
    a,
    quote: quotes.find((q) => q.id === a.quoteId),
    date: s.date,
    time: s.time,
    endTime: e.time,
    startMin,
    endMin: Math.min(startMin + durationMin, 1440),
    durationMin,
  };
}

export const toViews = (attentions: Attention[], quotes: Quote[]) =>
  attentions.map((a) => toView(a, quotes)).sort((x, y) => x.a.startAt.localeCompare(y.a.startAt) || x.a.id.localeCompare(y.a.id));

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, "");

/** Texto en el que se busca: cliente, patente, vehículo, servicio y referencia. Solo usa datos que existan. */
export function searchText(v: AttentionView): string {
  const q = v.quote;
  return norm([q?.customer.name, q?.vehicle?.plate, q?.vehicle?.brand, q?.vehicle?.model, q ? serviceById(q.serviceId)?.title : "", q?.code].filter(Boolean).join(" "));
}
export function matchesQuery(v: AttentionView, query: string): boolean {
  const terms = norm(query).split(" ").filter(Boolean);
  if (terms.length === 0) return true;
  const hay = searchText(v);
  return terms.every((t) => hay.includes(t));
}

export function filterViews(views: AttentionView[], statuses: AttentionStatus[] | null, query: string): AttentionView[] {
  return views.filter((v) => (!statuses || statuses.includes(v.a.status)) && matchesQuery(v, query));
}

export type AgendaStats = { today: number; pendiente: number; confirmada: number; en_proceso: number };
/** Indicadores del panel superior, calculados solo desde datos reales. "Hoy" excluye canceladas. */
export function computeStats(attentions: Attention[], today: string): AgendaStats {
  const s: AgendaStats = { today: 0, pendiente: 0, confirmada: 0, en_proceso: 0 };
  for (const a of attentions) {
    if (a.status === "pendiente") s.pendiente++;
    else if (a.status === "confirmada") s.confirmada++;
    else if (a.status === "en_proceso") s.en_proceso++;
    if (a.status !== "cancelada" && isoToWall(a.startAt).date === today) s.today++;
  }
  return s;
}

/** Próximas atenciones vigentes (aún no terminadas), de la más cercana a la más lejana. */
export function upcoming(attentions: Attention[], nowMs: number, limit: number): Attention[] {
  return attentions
    .filter((a) => isLive(a.status) && Date.parse(a.endAt) > nowMs)
    .sort((x, y) => x.startAt.localeCompare(y.startAt))
    .slice(0, limit);
}

/** Lunes de la semana de `date`. */
export const weekStart = (date: string) => addDays(date, 1 - isoWeekday(date));
export const weekDays = (date: string) => Array.from({ length: 7 }, (_, i) => addDays(weekStart(date), i));

/** Rejilla mensual: semanas completas (lunes a domingo) que cubren el mes de `date`. */
export function monthGrid(date: string): string[] {
  const first = `${date.slice(0, 7)}-01`;
  const start = weekStart(first);
  const [y, m] = date.split("-").map(Number);
  const last = addDays(`${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01`, -1);
  const days: string[] = [];
  for (let d = start; d <= last || days.length % 7 !== 0; d = addDays(d, 1)) days.push(d);
  return days;
}
export const addMonths = (date: string, n: number) => {
  const [y, m] = date.split("-").map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}-01`;
};

export type Placed<T> = { v: T; col: number; cols: number };
/** Reparte en columnas lo que se solapa en el tiempo (se muestran lado a lado, nunca uno sobre otro). Sirve para atenciones y tareas. */
export function layoutDay<T extends { startMin: number; endMin: number }>(views: T[], key: (v: T) => string): Placed<T>[] {
  const sorted = [...views].sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin || key(a).localeCompare(key(b)));
  const out: Placed<T>[] = [];
  let group: Placed<T>[] = [];
  let groupEnd = -1;
  const flush = () => {
    const cols = Math.max(1, ...group.map((p) => p.col + 1));
    for (const p of group) p.cols = cols;
    out.push(...group);
    group = [];
  };
  let colEnds: number[] = [];
  for (const v of sorted) {
    if (group.length && v.startMin >= groupEnd) {
      flush();
      colEnds = [];
    }
    let col = colEnds.findIndex((end) => end <= v.startMin);
    if (col === -1) col = colEnds.length;
    colEnds[col] = Math.max(v.endMin, v.startMin + 15); // alto mínimo visual
    group.push({ v, col, cols: 1 });
    groupEnd = Math.max(groupEnd, colEnds[col]);
  }
  if (group.length) flush();
  return out;
}
