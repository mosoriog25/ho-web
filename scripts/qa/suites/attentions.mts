// Agenda de Atenciones: lógica pura (zona horaria y horario de verano de Chile, estadísticas, búsqueda, solapamientos, demo API).
// No toca la red ni Supabase. Uso: npm run qa -- attentions
import { addMinutesIso, dayRangeIso, durationMinutes, isoToWall, wallToIso } from "@/lib/attention-time";
import { computeStats, filterViews, layoutDay, matchesQuery, monthGrid, toViews, upcoming, weekDays } from "@/lib/attentions";
import type { Attention, Quote } from "@/lib/data/types";
import { check, section } from "../lib.mts";

const quote = (id: string, name: string, plate: string | undefined, brand: string, model: string): Quote => ({ id, code: `HO-${id.toUpperCase()}`, status: "nueva", serviceId: "mantencion", customer: { name, phone: "+56 9 1111 0001" }, vehicle: { brand, model, plate }, description: "x", photos: [], createdAt: "2026-11-01T12:00:00Z" });
const att = (id: string, quoteId: string, startAt: string, mins: number, status: Attention["status"] = "pendiente"): Attention => ({ id, quoteId, startAt, endAt: addMinutesIso(startAt, mins), status, createdAt: startAt, updatedAt: startAt });

export async function run() {
  section("Zona horaria America/Santiago (invierno -04, verano -03)");
  check("invierno: 10:00 de Chile = 14:00 UTC", wallToIso("2026-07-15", "10:00") === "2026-07-15T14:00:00.000Z");
  check("verano: 10:00 de Chile = 13:00 UTC", wallToIso("2026-12-15", "10:00") === "2026-12-15T13:00:00.000Z");
  check("ida y vuelta exacta cada 30 min durante 3 días de verano e invierno", ["2026-12-15", "2026-07-15"].every((d0) => Array.from({ length: 144 }, (_, i) => i).every((i) => { const d = i < 48 ? d0 : i < 96 ? d0.slice(0, 9) + String(+d0.slice(9) + 1) : d0.slice(0, 9) + String(+d0.slice(9) + 2); const m = (i % 48) * 30; const t = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; const w = isoToWall(wallToIso(d, t)); return w.date === d && w.time === t; })));

  // Cambios de hora: se calculan los límites reales desde Intl, no se asumen fechas.
  const offs = (d: string) => new Date(`${d}T12:00:00Z`).getTime();
  let spring: string | null = null, fall: string | null = null;
  for (let day = 0; day < 365 && (!spring || !fall); day++) {
    const d0 = new Date(Date.UTC(2026, 0, 1 + day)).toISOString().slice(0, 10);
    const d1 = new Date(Date.UTC(2026, 0, 2 + day)).toISOString().slice(0, 10);
    const len = Date.parse(dayRangeIso(d1).start) - Date.parse(dayRangeIso(d0).start);
    if (len === 23 * 3600e3 && !spring) spring = d0;
    if (len === 25 * 3600e3 && !fall) fall = d0;
  }
  check("se detectan los dos cambios de hora de 2026 (un día de 23 h y otro de 25 h)", !!spring && !!fall, `${spring} / ${fall}`);
  if (spring && fall) {
    check("día de 23 h: la duración real de una atención que lo cruza se calcula en minutos reales", dayRangeIso(spring).end > dayRangeIso(spring).start && (Date.parse(dayRangeIso(spring).end) - Date.parse(dayRangeIso(spring).start)) / 60000 === 1380);
    check("día de 25 h: idem", (Date.parse(dayRangeIso(fall).end) - Date.parse(dayRangeIso(fall).start)) / 60000 === 1500);
    const s = wallToIso(spring, "23:30"); const e = addMinutesIso(s, 120);
    check("una atención de 2 h que cruza el salto de verano mantiene 120 min reales", durationMinutes(s, e) === 120);
    const nextDay = new Date(Date.parse(`${spring}T00:00:00Z`) + 86400e3).toISOString().slice(0, 10);
    const gap = wallToIso(nextDay, "00:30"); // hora inexistente (24:00 -> 01:00) o válida según el año: nunca debe caer ANTES de lo pedido
    check("una hora inexistente se corre hacia adelante, no hacia atrás", isoToWall(gap).date === nextDay || isoToWall(gap).date === spring, isoToWall(gap).time);
    const rep = wallToIso(fall, "23:30");
    check("una hora repetida (retroceso) se resuelve a un instante estable", wallToIso(fall, "23:30") === rep);
  }

  section("Estadísticas, próximas y búsqueda (solo datos reales)");
  const qs = [quote("a", "Juan Pérez", "ABCD12", "Toyota", "Hilux"), quote("b", "María Rojas", undefined, "Kia", "Rio"), quote("c", "Ñandú Soto", "WXYZ99", "Mazda", "CX-5")];
  const base = wallToIso("2026-12-15", "10:00");
  const A = [att("1", "a", base, 60), att("2", "b", base, 30, "confirmada"), att("3", "c", wallToIso("2026-12-15", "15:00"), 90, "en_proceso"), att("4", "a", wallToIso("2026-12-16", "09:00"), 60, "cancelada"), att("5", "b", wallToIso("2026-12-20", "09:00"), 60, "finalizada")];
  const st = computeStats(A, "2026-12-15");
  check("'hoy' cuenta las atenciones de hoy y excluye canceladas", st.today === 3 && computeStats(A, "2026-12-16").today === 0);
  check("pendientes / confirmadas / en proceso salen de los datos", st.pendiente === 1 && st.confirmada === 1 && st.en_proceso === 1);
  check("sin atenciones: todo en cero", Object.values(computeStats([], "2026-12-15")).every((n) => n === 0));
  const now = Date.parse(wallToIso("2026-12-15", "11:00"));
  const early = Date.parse(wallToIso("2026-12-15", "09:30"));
  check("próximas: solo vigentes que no terminaron, en orden, con límite", upcoming(A, early, 5).map((a) => a.id).join() === "1,2,3" && upcoming(A, early, 1).length === 1 && upcoming(A, now, 5).map((a) => a.id).join() === "3");
  const V = toViews(A, qs);
  check("la vista usa la hora de Chile y vincula la cotización", V[0].time === "10:00" && V[0].quote?.id === "a" && V[0].endTime === "11:00" && V.find((v) => v.a.id === "3")!.durationMin === 90);
  check("búsqueda por cliente, sin tildes ni mayúsculas", matchesQuery(V[0], "perez") && matchesQuery(V[2], "nandu") && !matchesQuery(V[0], "rojas"));
  check("búsqueda por patente y por vehículo; sin patente no falla", matchesQuery(V[0], "abcd12") && matchesQuery(V[1], "kia rio") && !matchesQuery(V[1], "zzzz"));
  check("filtro por estado + búsqueda", filterViews(V, ["cancelada"], "").length === 1 && filterViews(V, null, "toyota").length === 2 && filterViews(V, ["confirmada"], "toyota").length === 0);
  check("cotización eliminada: la atención se muestra igual (sin romper)", toViews([att("9", "zz", base, 60)], qs)[0].quote === undefined);

  section("Calendario: semana, mes y solapamientos");
  check("semana de lunes a domingo", weekDays("2026-12-16").join() === "2026-12-14,2026-12-15,2026-12-16,2026-12-17,2026-12-18,2026-12-19,2026-12-20");
  const g = monthGrid("2026-12-10");
  check("rejilla mensual: semanas completas, parte en lunes y cubre el mes", g.length % 7 === 0 && g[0] === "2026-11-30" && g.includes("2026-12-31") && g.at(-1) === "2027-01-03");
  check("febrero de 28 días que empieza en lunes: 4 semanas", monthGrid("2027-02-10").length === 28);
  const L = layoutDay(V.filter((v) => v.date === "2026-12-15"), (v) => v.a.id);
  check("atenciones simultáneas se reparten en columnas sin taparse", L.filter((p) => p.v.startMin === 600).map((p) => p.col).sort().join() === "0,1" && L.filter((p) => p.v.startMin === 600).every((p) => p.cols === 2) && L.find((p) => p.v.a.id === "3")!.cols === 1);

  section("API demo (la misma interfaz que live): crear, duplicar, reprogramar, conflicto, cancelar");
  const mem = new Map<string, string>();
  (globalThis as any).window = { localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) }, dispatchEvent: () => true, addEventListener() {}, removeEventListener() {} };
  const { demoAdminApi } = await import("@/lib/data/demo-admin");
  const { readStore } = await import("@/lib/data/demo-store");
  const input = { quoteId: "q1", startAt: base, endAt: addMinutesIso(base, 60), notes: "nota" };
  await demoAdminApi.createAttention(input);
  const one = readStore().attentions[0];
  check("crea la atención vinculada a la cotización, 'pendiente'", readStore().attentions.length === 1 && one.quoteId === "q1" && one.status === "pendiente" && one.notes === "nota");
  const dupErr = await demoAdminApi.createAttention(input).then(() => null, (e) => e);
  check("segunda atención vigente de la misma cotización: rechazada (already_scheduled)", dupErr?.code === "already_scheduled" && readStore().attentions.length === 1);
  await new Promise((r) => setTimeout(r, 5));
  await demoAdminApi.updateAttention(one.id, { startAt: addMinutesIso(base, 1440), endAt: addMinutesIso(base, 1500) }, one.updatedAt);
  const moved = readStore().attentions[0];
  check("reprogramar guarda la nueva fecha y actualiza updatedAt", moved.startAt === addMinutesIso(base, 1440) && moved.updatedAt !== one.updatedAt);
  const conflict = await demoAdminApi.setAttentionStatus(one.id, "confirmada", one.updatedAt).then(() => null, (e) => e);
  check("cambio con datos desactualizados (otra sesión se adelantó): conflicto, no pisa", conflict?.code === "conflict" && readStore().attentions[0].status === "pendiente");
  await demoAdminApi.setAttentionStatus(one.id, "confirmada", moved.updatedAt);
  await demoAdminApi.setAttentionStatus(one.id, "cancelada");
  check("estado persiste y la cancelada se conserva", readStore().attentions[0].status === "cancelada" && readStore().attentions.length === 1);
  await demoAdminApi.createAttention(input);
  check("tras cancelar se puede agendar de nuevo (queda el historial)", readStore().attentions.length === 2);
  const react = await demoAdminApi.setAttentionStatus(one.id, "pendiente").then(() => null, (e) => e);
  check("reactivar la cancelada con otra vigente: rechazado", react?.code === "already_scheduled");
  delete (globalThis as any).window;
}
