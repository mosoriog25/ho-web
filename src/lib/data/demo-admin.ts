import { bookingRules } from "@/config/booking";
import { computeAvailability } from "../availability";
import { isoToWall } from "../attention-time";
import { addDays, nowInZone } from "../chile-time";
import { newCode } from "./demo-api";
import { readStore, tryWriteStore, updateStore, writeStore, type Store } from "./demo-store";
import { normalizePlate } from "../validation";
import { HoApiError, type AppNotification, type Task, type Appointment, type AppointmentStatus, type Attention, type HoAdminApi, type ManualQuoteDraft, type Quote, type QuoteStepResult } from "./types";
import { computeReminders } from "../tasks";

// ============================================================================
// ADMIN EN MODO DEMO. Todo vive en este navegador; nada de esto es real.
// ============================================================================

export const DEMO_TEAM = [{ id: "Diego", name: "Diego" }, { id: "Cristóbal", name: "Cristóbal" }] as const;

/** Quién usa el Admin en modo demo (el mismo valor que guarda AdminProvider). */
const demoMe = () => {
  try {
    return window.localStorage.getItem("ho-demo-user") === "Cristóbal" ? "Cristóbal" : "Diego";
  } catch {
    return "Diego";
  }
};
const fmtDue = (iso?: string) => {
  if (!iso) return undefined;
  const w = isoToWall(iso);
  return `${w.date.split("-").reverse().join("-")} ${w.time}`;
};
const assignedNotes = (t: Task, users: string[], me: string, nowIso: string): AppNotification[] =>
  users.filter((u) => u !== me).map((u) => ({ id: crypto.randomUUID(), kind: "task_assigned", taskId: t.id, title: `Nueva tarea: ${t.title}`, body: fmtDue(t.dueAt), createdAt: nowIso, userId: u }));

/** Genera los recordatorios que corresponden ahora (idempotente por dedupeKey). La web demo lo ejecuta mientras el Admin está abierto. */
export function runDemoReminders(nowMs: number = new Date().getTime()) {
  const s = readStore();
  const due = computeReminders(s.tasks, nowMs, Object.fromEntries(s.tasks.flatMap((t) => Object.entries(t.assignedAt ?? {}).map(([u, at]) => [`${t.id}:${u}`, at]))));
  const have = new Set(s.notifications.map((n) => `${n.userId}|${n.dedupeKey}`));
  const fresh = due.filter((d) => !have.has(`${d.userId}|${d.dedupeKey}`));
  if (!fresh.length) return 0;
  const nowIso = new Date(nowMs).toISOString();
  updateStore((st) => ({ ...st, notifications: [...st.notifications, ...fresh.map((d): AppNotification => ({ id: crypto.randomUUID(), kind: "task_reminder", taskId: d.taskId, title: d.title, body: d.body, createdAt: nowIso, userId: d.userId, dedupeKey: d.dedupeKey }))] }));
  return fresh.length;
}

export const demoAdminApi: HoAdminApi = {
  async createTask(input) {
    const now = new Date().toISOString();
    const t: Task = { id: crypto.randomUUID(), title: input.title.trim(), description: input.description?.trim() || undefined, dueAt: input.dueAt ?? undefined, address: input.address?.trim() || undefined, priority: input.priority, status: "pendiente", reminderOffsets: input.reminderOffsets, quoteId: input.quoteId ?? undefined, attentionId: input.attentionId ?? undefined, assignees: [...new Set(input.assignees)], createdBy: demoMe(), createdAt: now, updatedAt: now, remindersFrom: now, assignedAt: Object.fromEntries([...new Set(input.assignees)].map((u) => [u, now])) };
    updateStore((s) => ({ ...s, tasks: [...s.tasks, t], notifications: [...s.notifications, ...assignedNotes(t, t.assignees, demoMe(), now)] }));
  },

  async updateTask(id, patch, expectedUpdatedAt) {
    const cur = readStore().tasks.find((t) => t.id === id);
    if (!cur) throw new HoApiError("unavailable", "No se encontró la tarea.");
    if (expectedUpdatedAt && cur.updatedAt !== expectedUpdatedAt) throw new HoApiError("conflict", "Esto cambió en otra sesión. Revisa los datos y vuelve a intentar.");
    const me = demoMe();
    const now = new Date().toISOString();
    const assignees = patch.assignees ? [...new Set(patch.assignees)] : cur.assignees;
    const added = assignees.filter((u) => !cur.assignees.includes(u));
    const timeChanged = (patch.dueAt !== undefined && (patch.dueAt ?? undefined) !== cur.dueAt) || (patch.reminderOffsets !== undefined && patch.reminderOffsets.join() !== cur.reminderOffsets.join());
    const next: Task = {
      ...cur,
      title: patch.title?.trim() ?? cur.title,
      description: patch.description === undefined ? cur.description : patch.description?.trim() || undefined,
      dueAt: patch.dueAt === undefined ? cur.dueAt : patch.dueAt ?? undefined,
      address: patch.address === undefined ? cur.address : patch.address?.trim() || undefined,
      priority: patch.priority ?? cur.priority,
      reminderOffsets: patch.reminderOffsets ?? cur.reminderOffsets,
      quoteId: patch.quoteId === undefined ? cur.quoteId : patch.quoteId ?? undefined,
      attentionId: patch.attentionId === undefined ? cur.attentionId : patch.attentionId ?? undefined,
      assignees,
      assignedAt: { ...Object.fromEntries(assignees.map((u) => [u, cur.assignedAt?.[u] ?? now])), ...Object.fromEntries(added.map((u) => [u, now])) },
      remindersFrom: timeChanged ? now : cur.remindersFrom,
      updatedAt: now,
    };
    updateStore((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? next : t)), notifications: [...s.notifications, ...assignedNotes(next, added, me, now)] }));
  },

  async setTaskStatus(id, status, expectedUpdatedAt) {
    const cur = readStore().tasks.find((t) => t.id === id);
    if (!cur) throw new HoApiError("unavailable", "No se encontró la tarea.");
    if (expectedUpdatedAt && cur.updatedAt !== expectedUpdatedAt) throw new HoApiError("conflict", "Esto cambió en otra sesión. Revisa los datos y vuelve a intentar.");
    const now = new Date().toISOString();
    updateStore((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, status, completedAt: status === "completada" ? now : undefined, updatedAt: now } : t)) }));
  },

  async markNotificationsRead(ids) {
    const me = demoMe();
    const now = new Date().toISOString();
    updateStore((s) => ({ ...s, notifications: s.notifications.map((n) => (n.userId === me && !n.readAt && (ids === "all" || ids.includes(n.id)) ? { ...n, readAt: now } : n)) }));
  },

  async setAppointmentStatus(id, status: AppointmentStatus) {
    updateStore((s) => ({ ...s, appointments: s.appointments.map((a) => (a.id === id ? { ...a, status } : a)) }));
  },

  async completeAppointment(id, info) {
    updateStore((s) => ({
      ...s,
      appointments: s.appointments.map((a) => (a.id === id ? { ...a, status: "completada", workDone: info.workDone || undefined, km: info.km || undefined } : a)),
    }));
  },

  async rescheduleAppointment(id, date, time) {
    const s = readStore();
    const others = s.appointments.filter((a) => a.id !== id);
    // Desde el Admin no aplica la anticipación mínima: H&O puede mover una hora para hoy mismo.
    const av = computeAvailability({
      rules: { ...bookingRules, minAdvanceHours: 0 },
      blocks: s.blocks,
      appointments: others,
      now: nowInZone(bookingRules.timezone),
    });
    if (!av[date]?.includes(time)) throw new HoApiError("slot_taken", "Esa hora no está libre.");
    updateStore((st) => ({ ...st, appointments: st.appointments.map((a) => (a.id === id ? { ...a, date, time } : a)) }));
  },

  async blockSlot(date, time) {
    updateStore((s) => {
      if (s.blocks.some((b) => b.date === date && b.time === time)) return s;
      return { ...s, blocks: [...s.blocks, { id: crypto.randomUUID(), date, time }] };
    });
  },

  async unblock(id) {
    updateStore((s) => ({ ...s, blocks: s.blocks.filter((b) => b.id !== id) }));
  },

  async assignAppointment(id, memberId) {
    updateStore((s) => ({ ...s, appointments: s.appointments.map((a) => (a.id === id ? { ...a, assignedTo: memberId ?? undefined } : a)) }));
  },

  async createAttention(input) {
    const s = readStore();
    if (s.attentions.some((a) => a.quoteId === input.quoteId && a.status !== "cancelada")) throw new HoApiError("already_scheduled", "Esta cotización ya tiene una atención vigente.");
    const now = new Date().toISOString();
    const a: Attention = { id: crypto.randomUUID(), quoteId: input.quoteId, startAt: input.startAt, endAt: input.endAt, status: "pendiente", notes: input.notes || undefined, assignedTo: input.assignedTo ?? undefined, createdAt: now, updatedAt: now };
    updateStore((st) => ({ ...st, attentions: [...st.attentions, a] }));
  },

  async updateAttention(id, patch, expectedUpdatedAt) {
    const cur = readStore().attentions.find((a) => a.id === id);
    if (!cur) throw new HoApiError("unavailable", "No se encontró la atención.");
    if (expectedUpdatedAt && cur.updatedAt !== expectedUpdatedAt) throw new HoApiError("conflict", "Esta atención cambió en otra sesión. Revisa los datos y vuelve a intentar.");
    const now = new Date().toISOString();
    updateStore((st) => ({
      ...st,
      attentions: st.attentions.map((a) => a.id === id ? { ...a, startAt: patch.startAt ?? a.startAt, endAt: patch.endAt ?? a.endAt, notes: patch.notes === undefined ? a.notes : patch.notes || undefined, assignedTo: patch.assignedTo === undefined ? a.assignedTo : patch.assignedTo ?? undefined, updatedAt: now } : a),
    }));
  },

  async setAttentionStatus(id, status, expectedUpdatedAt) {
    const s = readStore();
    const cur = s.attentions.find((a) => a.id === id);
    if (!cur) throw new HoApiError("unavailable", "No se encontró la atención.");
    if (expectedUpdatedAt && cur.updatedAt !== expectedUpdatedAt) throw new HoApiError("conflict", "Esta atención cambió en otra sesión. Revisa los datos y vuelve a intentar.");
    if (cur.status === "cancelada" && status !== "cancelada" && s.attentions.some((a) => a.quoteId === cur.quoteId && a.id !== id && a.status !== "cancelada")) throw new HoApiError("already_scheduled", "Esta cotización ya tiene otra atención vigente.");
    const now = new Date().toISOString();
    updateStore((st) => ({ ...st, attentions: st.attentions.map((a) => (a.id === id ? { ...a, status, updatedAt: now } : a)) }));
  },

  async quoteStep(id, action, opts) {
    const actor = opts?.actor ?? "Diego";
    const now = new Date().toISOString();
    const q0 = readStore().quotes.find((q) => q.id === id);
    if (!q0) throw new HoApiError("invalid", "No encontramos esta cotización.");
    const done = (q: Quote, outcome: QuoteStepResult["outcome"]): QuoteStepResult => ({ outcome, status: q.status, respondedBy: q.respondedBy, respondedAt: q.respondedAt, confirmedBy: q.confirmedBy, confirmedAt: q.confirmedAt });
    const clear = { respondedBy: undefined, respondedAt: undefined, confirmedBy: undefined, confirmedAt: undefined };
    let patch: Partial<Quote> | null = null;
    let outcome: QuoteStepResult["outcome"] = "ok";
    const s = q0.status;
    if (action === "review") (s === "nueva" ? (patch = { status: "en_revision" }) : (outcome = s === "en_revision" ? "already" : "conflict"));
    else if (action === "unreview") (s === "en_revision" ? (patch = { status: "nueva" }) : (outcome = s === "nueva" ? "already" : "conflict"));
    else if (action === "respond") (s === "nueva" || s === "en_revision" ? (patch = { status: "respondida", respondedBy: actor, respondedAt: now }) : (outcome = "already"));
    else if (action === "confirm") (s === "respondida" ? (patch = { status: "confirmada", confirmedBy: actor, confirmedAt: now }) : (outcome = s === "confirmada" ? "already" : "conflict"));
    else if (action === "unconfirm") (s === "confirmada" ? (patch = { status: "respondida", confirmedBy: undefined, confirmedAt: undefined }) : (outcome = s === "respondida" ? "already" : "conflict"));
    else (s === "respondida" || s === "confirmada" ? (patch = { status: opts?.to ?? "en_revision", ...clear }) : (outcome = s === (opts?.to ?? "en_revision") ? "already" : "conflict"));
    if (!patch) return done(q0, outcome);
    const next = { ...q0, ...patch };
    updateStore((st) => ({ ...st, quotes: st.quotes.map((q) => (q.id === id ? next : q)) }));
    return done(next, "ok");
  },

  async createManualQuote(requestId, draft) {
    const s = readStore();
    const hit = s.quotes.find((q) => q.id === requestId);
    if (hit) return { id: hit.id, code: hit.code, created: false };
    const code = newCode(new Set(s.quotes.map((q) => q.code)));
    const ok = tryWriteStore({ ...s, quotes: [demoQuoteFrom(requestId, code, draft), ...s.quotes] });
    if (!ok) throw new HoApiError("unavailable", "No hay espacio en este navegador para guardar. Prueba sin fotos o borra los datos de prueba.");
    return { id: requestId, code, created: true };
  },

  async updateQuote(id, draft) {
    updateStore((s) => ({ ...s, quotes: s.quotes.map((q) => (q.id === id ? demoQuoteFrom(id, q.code, draft, q) : q)) }));
  },
};

const demoQuoteFrom = (id: string, code: string, d: ManualQuoteDraft, prev?: Quote): Quote => ({
  id,
  code,
  status: prev?.status ?? "nueva",
  serviceId: d.serviceId as Quote["serviceId"],
  customer: { name: d.name.trim(), phone: d.phone.trim(), email: d.email.trim() || undefined },
  vehicle: { plate: d.plate.trim() ? normalizePlate(d.plate) : undefined, brand: d.brand.trim() || undefined, model: d.model.trim() || undefined, year: d.year.trim() ? Number(d.year) : undefined },
  description: d.description.trim(),
  photos: prev?.photos ?? d.photos,
  createdAt: prev?.createdAt ?? new Date().toISOString(),
  isDemo: true,
  source: prev?.source === "web" ? "web" : (d.source === "web" ? "otro" : d.source),
  createdBy: prev?.createdBy ?? d.assignedTo ?? "Diego",
  assignedTo: d.assignedTo || undefined,
  internalNote: d.note.trim() || undefined,
  estimatedAmount: d.amount.trim() ? Number(d.amount.replace(/\D/g, "")) : undefined,
});

export function clearDemoData() {
  writeStore({ appointments: [], blocks: [], quotes: [], attentions: [], tasks: [], notifications: [] });
}

/** Datos de ejemplo claramente inventados, relativos a hoy, para probar el Admin. */
export function loadDemoExamples() {
  const now = nowInZone(bookingRules.timezone);
  const s: Store = readStore();
  const codes = new Set<string>();
  const mk = (p: Omit<Appointment, "id" | "code" | "createdAt" | "isDemo">): Appointment => {
    const code = newCode(codes);
    codes.add(code);
    return { ...p, id: crypto.randomUUID(), code, createdAt: new Date().toISOString(), isDemo: true };
  };
  const day = (n: number) => addDays(now.date, n);
  // Se usan días con atención según las reglas demo (lunes a viernes); si hoy es fin de semana, igual se ven en la agenda.
  const appts: Appointment[] = [
    mk({ serviceId: "mantencion", vehicle: { plate: "DEMO11", brand: "Toyota", model: "Hilux", year: 2019 }, customer: { name: "Juan Pérez (demo)", phone: "+56 9 1111 0001" }, date: now.date, time: "09:00", comment: "Cambio de aceite y revisión general.", status: "confirmada" }),
    mk({ serviceId: "reparaciones", vehicle: { plate: "DEMO22", brand: "Mazda", model: "BT-50", year: 2017 }, customer: { name: "Carlos Soto (demo)", phone: "+56 9 1111 0002" }, date: now.date, time: "11:00", comment: "Suena algo adelante cuando freno.", status: "en_servicio" }),
    mk({ serviceId: "revision-tecnica", vehicle: { plate: "DEMO33", brand: "Suzuki", model: "Grand Vitara" }, customer: { name: "Marta Rojas (demo)", phone: "+56 9 1111 0003" }, date: now.date, time: "15:00", status: "confirmada" }),
    mk({ serviceId: "lavado", vehicle: { plate: "DEMO44", brand: "Hyundai", model: "Accent", year: 2016 }, customer: { name: "Pedro Díaz (demo)", phone: "+56 9 1111 0004" }, date: day(1), time: "10:00", status: "pendiente", comment: "" }),
    mk({ serviceId: "mantencion", vehicle: { plate: "DEMO55", brand: "Ford", model: "Ranger", year: 2020 }, customer: { name: "Ana Torres (demo)", phone: "+56 9 1111 0005", email: "ana.demo@example.com" }, date: day(1), time: "12:00", status: "pendiente", comment: "Me aparece una luz en el tablero." }),
    mk({ serviceId: "mantencion", vehicle: { plate: "DEMO11", brand: "Toyota", model: "Hilux", year: 2019 }, customer: { name: "Juan Pérez (demo)", phone: "+56 9 1111 0001" }, date: day(-60), time: "10:00", status: "completada", workDone: "Cambio de aceite y filtros. Revisión de frenos.", km: 74200 }),
    mk({ serviceId: "reparaciones", vehicle: { plate: "DEMO33", brand: "Suzuki", model: "Grand Vitara" }, customer: { name: "Marta Rojas (demo)", phone: "+56 9 1111 0003" }, date: day(-20), time: "16:00", status: "completada", workDone: "Cambio de pastillas de freno delanteras.", km: 112500 }),
  ];
  const quotes: Quote[] = [
    { id: crypto.randomUUID(), code: "HO-Q001", status: "nueva", serviceId: "carroceria-pintura", customer: { name: "Luis Vega (demo)", phone: "+56 9 1111 0006" }, vehicle: { plate: "DEMO66", brand: "Chevrolet", model: "Aveo" }, description: "Se me soltó la pintura del portón y tiene un golpe en la esquina trasera.", photos: [], createdAt: new Date().toISOString(), isDemo: true, source: "web" },
    { id: crypto.randomUUID(), code: "HO-Q002", status: "nueva", serviceId: "consignacion", customer: { name: "Rosa Muñoz (demo)", phone: "+56 9 1111 0007" }, vehicle: { plate: "DEMO77", brand: "Kia", model: "Rio" }, description: "Quiero vender mi auto y no sé por dónde partir.", photos: [], createdAt: new Date().toISOString(), isDemo: true, source: "web" },
    { id: crypto.randomUUID(), code: "HO-Q003", status: "en_revision", serviceId: "reparaciones", customer: { name: "Diego Mena (demo)", phone: "+56 9 1111 0008" }, description: "Pierde líquido debajo del auto cuando lo estaciono.", photos: [], createdAt: new Date().toISOString(), isDemo: true, source: "web" },
    { id: crypto.randomUUID(), code: "HO-Q004", status: "respondida", serviceId: "carroceria-pintura", customer: { name: "Elena Pizarro (demo)", phone: "+56 9 1111 0009" }, vehicle: { plate: "DEMO88", brand: "Volkswagen", model: "Gol" }, description: "Choque en el costado frontal derecho.", photos: [], createdAt: new Date().toISOString(), isDemo: true, source: "web" },
  ];
  writeStore({ ...s, appointments: [...s.appointments, ...appts], quotes: [...s.quotes, ...quotes] });
}
