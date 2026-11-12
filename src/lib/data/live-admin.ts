import type { SupabaseClient } from "@supabase/supabase-js";
import { bookingRules, type BookingRules } from "@/config/booking";
import type { ServiceId } from "@/config/services";
import { computeAvailability } from "../availability";
import { addDays, nowInZone } from "../chile-time";
import type { ManualQuoteDraft } from "./types";
import { formatPhoneDisplay } from "../phone";
import type { QuoteSource } from "../manual-quote";
import { createSupabaseBrowserClient } from "../supabase/client";
import type { Store } from "./demo-store";
import { dataUrlToBlob, putPhoto } from "./live-api";
import { HoApiError, type Appointment, type AppointmentStatus, type Attention, type AttentionStatus, type HoAdminApi, type Quote, type QuoteStatus, type QuoteStepResult, type ReminderOffset, type StaffRole, type Task, type TaskPriority, type TaskStatus, type AppNotification, type TeamMember, type TimeBlock } from "./types";

// ============================================================================
// ADMIN LIVE. Todo se hace en el NAVEGADOR con la sesión del personal (clave anon + JWT del usuario): quien manda es RLS
// (is_staff()). No se usa la service role aquí. Las restricciones de la base (índice único de doble reserva, trigger de
// horas bloqueadas) son la última palabra; la validación de este archivo solo da mensajes más claros.
// ============================================================================

export type AdminRules = Pick<BookingRules, "slotMinutes" | "capacityPerSlot" | "minAdvanceHours" | "horizonDays" | "weekly">;
/** `attentionsReady=false`: la migración 0007 aún no se ejecutó en Supabase (la agenda de atenciones avisa, el resto sigue igual). */
export type AdminSnapshot = Store & {
  rules: AdminRules; testRules: boolean; team: TeamMember[]; attentionsReady: boolean;
  /** `tasksReady=false`: la migración 0008 aún no se ejecutó (Tareas avisa; el resto del Admin sigue igual). */
  tasksReady: boolean;
  unreadCount: number;
  /** Quién está usando el Admin (de la sesión) y su rol. */
  me: { id: string; role: StaffRole } | null;
};

const hm = (t: string) => t.slice(0, 5); // "09:00:00" -> "09:00"
const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
const BASE_RULES: AdminRules = { slotMinutes: bookingRules.slotMinutes, capacityPerSlot: 1, minAdvanceHours: 0, horizonDays: 30, weekly: {} };

type CustomerRow = { name: string; phone: string; email: string | null };
type VehicleRow = { plate: string; brand: string; model: string; year: number | null };

const APPT_SELECT_BASE =
  "id, code, status, service_id, slot_date, slot_time, comment, work_done, km, created_at, customer:customers(name, phone, email), vehicle:vehicles(plate, brand, model, year)";
// assigned_to existe desde la migración 0006; si aún no se ejecutó, el Admin sigue funcionando sin responsable.
const APPT_SELECT = `${APPT_SELECT_BASE}, assigned_to`;
const QUOTE_SELECT_BASE =
  "id, code, status, service_id, description, vehicle_brand, vehicle_model, vehicle_plate, created_at, customer:customers(name, phone, email), photos:quote_photos(storage_path, created_at)";
// Columnas de la migración 0008 (origen, quién la registró, responsable, nota, monto, año). Sin la migración se relee sin ellas.
const QUOTE_SELECT_0008 = `${QUOTE_SELECT_BASE}, source, created_by, assigned_to, internal_note, estimated_amount, vehicle_year`;
// Migración 0009: quién respondió y quién confirmó.
const QUOTE_SELECT = `${QUOTE_SELECT_0008}, responded_by_name, responded_at, confirmed_by_name, confirmed_at`;

type ApptRow = {
  id: string; code: string; status: AppointmentStatus; service_id: string; slot_date: string; slot_time: string;
  comment: string | null; work_done: string | null; km: number | null; created_at: string; assigned_to?: string | null;
  customer: CustomerRow | CustomerRow[] | null; vehicle: VehicleRow | VehicleRow[] | null;
};
type QuoteRow = {
  id: string; code: string; status: QuoteStatus; service_id: string; description: string; vehicle_brand: string | null; vehicle_model: string | null;
  vehicle_plate: string | null; created_at: string; customer: CustomerRow | CustomerRow[] | null;
  photos: { storage_path: string; created_at: string }[] | null;
  source?: QuoteSource; created_by?: string | null; assigned_to?: string | null; internal_note?: string | null; estimated_amount?: number | null; vehicle_year?: number | null;
  responded_by_name?: string | null; responded_at?: string | null; confirmed_by_name?: string | null; confirmed_at?: string | null;
};

type AttentionRow = { id: string; quote_id: string; start_at: string; end_at: string; status: AttentionStatus; notes: string | null; assigned_to: string | null; created_at: string; updated_at: string };
const ATTENTION_SELECT = "id, quote_id, start_at, end_at, status, notes, assigned_to, created_at, updated_at";

export function mapAttention(r: AttentionRow): Attention {
  return { id: r.id, quoteId: r.quote_id, startAt: r.start_at, endAt: r.end_at, status: r.status, notes: r.notes ?? undefined, assignedTo: r.assigned_to ?? undefined, createdAt: r.created_at, updatedAt: r.updated_at };
}

type TaskRow = {
  id: string; title: string; description: string | null; due_at: string | null; address: string | null; priority: TaskPriority; status: TaskStatus;
  reminder_offsets: number[] | null; quote_id: string | null; attention_id: string | null; created_by: string | null; completed_at: string | null;
  created_at: string; updated_at: string; assignees: { user_id: string }[] | null;
};
type NotificationRow = { id: string; kind: AppNotification["kind"]; task_id: string | null; title: string; body: string | null; created_at: string; read_at: string | null };
const TASK_SELECT = "id, title, description, due_at, address, priority, status, reminder_offsets, quote_id, attention_id, created_by, completed_at, created_at, updated_at, assignees:task_assignees(user_id)";
const NOTIF_SELECT = "id, kind, task_id, title, body, created_at, read_at";

export function mapTask(r: TaskRow): Task {
  return {
    id: r.id, title: r.title, description: r.description ?? undefined, dueAt: r.due_at ?? undefined, address: r.address ?? undefined, priority: r.priority, status: r.status,
    reminderOffsets: (r.reminder_offsets ?? []) as ReminderOffset[], quoteId: r.quote_id ?? undefined, attentionId: r.attention_id ?? undefined,
    assignees: (r.assignees ?? []).map((a) => a.user_id), createdBy: r.created_by ?? undefined, completedAt: r.completed_at ?? undefined, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}
export const mapNotification = (r: NotificationRow): AppNotification => ({ id: r.id, kind: r.kind, taskId: r.task_id ?? undefined, title: r.title, body: r.body ?? undefined, createdAt: r.created_at, readAt: r.read_at ?? undefined });

export function mapAppointment(r: ApptRow): Appointment {
  const c = one(r.customer);
  const v = one(r.vehicle);
  return {
    id: r.id,
    code: r.code,
    status: r.status,
    serviceId: r.service_id as ServiceId,
    vehicle: { plate: v?.plate ?? "", brand: v?.brand ?? "", model: v?.model ?? "", year: v?.year ?? undefined },
    customer: { name: c?.name ?? "(sin nombre)", phone: formatPhoneDisplay(c?.phone ?? ""), email: c?.email ?? undefined },
    date: r.slot_date,
    time: hm(r.slot_time),
    comment: r.comment ?? undefined,
    createdAt: r.created_at,
    workDone: r.work_done ?? undefined,
    km: r.km ?? undefined,
    assignedTo: r.assigned_to ?? undefined,
  };
}

// ---------------------------------------------------------------- fotos privadas (URLs firmadas de lectura)
// El bucket `quote-photos` es privado: no existe ninguna URL pública. El staff firma enlaces de 1 hora con SU sesión
// (política "staff read quote photos"). Se guardan en memoria y se renuevan 15 min antes de vencer, para que las
// fotos no se recarguen en cada refresco de datos.
const PHOTO_BUCKET = "quote-photos";
const SIGN_SECONDS = 60 * 60;
const RESIGN_BEFORE_MS = 15 * 60 * 1000;
const signed = new Map<string, { url: string; expires: number }>();

/** Olvida las URLs firmadas (al cerrar sesión). */
export function clearPhotoUrls() {
  signed.clear();
}

async function signPhotoUrls(db: SupabaseClient, paths: string[]): Promise<Map<string, string>> {
  const now = Date.now();
  const need = [...new Set(paths)].filter((p) => (signed.get(p)?.expires ?? 0) - now < RESIGN_BEFORE_MS);
  if (need.length > 0) {
    const { data, error } = await db.storage.from(PHOTO_BUCKET).createSignedUrls(need, SIGN_SECONDS);
    if (!error) for (const it of data ?? []) if (it.path && it.signedUrl) signed.set(it.path, { url: it.signedUrl, expires: now + SIGN_SECONDS * 1000 });
  }
  const out = new Map<string, string>();
  for (const p of paths) {
    const hit = signed.get(p);
    if (hit) out.set(p, hit.url);
  }
  return out;
}

export function mapQuote(r: QuoteRow, urls: Map<string, string> = new Map()): Quote {
  const c = one(r.customer);
  const photos = [...(r.photos ?? [])]
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.storage_path.localeCompare(b.storage_path))
    .map((p) => urls.get(p.storage_path))
    .filter((u): u is string => !!u);
  return {
    id: r.id,
    code: r.code,
    status: r.status,
    serviceId: r.service_id as ServiceId,
    customer: { name: c?.name ?? "(sin nombre)", phone: formatPhoneDisplay(c?.phone ?? ""), email: c?.email ?? undefined },
    vehicle: { brand: r.vehicle_brand ?? undefined, model: r.vehicle_model ?? undefined, plate: r.vehicle_plate ?? undefined, year: r.vehicle_year ?? undefined },
    description: r.description,
    photos,
    createdAt: r.created_at,
    source: r.source ?? "web",
    createdBy: r.created_by ?? undefined,
    assignedTo: r.assigned_to ?? undefined,
    internalNote: r.internal_note ?? undefined,
    estimatedAmount: r.estimated_amount ?? undefined,
    respondedBy: r.responded_by_name ?? undefined,
    respondedAt: r.responded_at ?? undefined,
    confirmedBy: r.confirmed_by_name ?? undefined,
    confirmedAt: r.confirmed_at ?? undefined,
  };
}

/** Lee todo lo que necesita el Admin. Recibe el cliente para poder probarse con cualquier sesión. */
export async function fetchAdminSnapshot(db: SupabaseClient): Promise<AdminSnapshot> {
  const today = nowInZone(bookingRules.timezone).date;
  const apptQuery = (cols: string) => db.from("appointments").select(cols).order("slot_date", { ascending: false }).order("slot_time", { ascending: false }).limit(1000);
  const quoteQuery = (cols: string) => db.from("quotes").select(cols).order("created_at", { ascending: false }).limit(500);
  const since = new Date(Date.now() - 60 * 86400e3).toISOString(); // tareas cerradas: solo los últimos 60 días
  const [apptsFirst, blocks, quotesFirst, rulesQ, settingsQ, teamQ0, attQ, taskQ, notifQ, unreadQ, sessionQ] = await Promise.all([
    apptQuery(APPT_SELECT),
    db.from("time_blocks").select("id, slot_date, slot_time, reason").gte("slot_date", addDays(today, -30)),
    quoteQuery(QUOTE_SELECT),
    db.from("availability_rules").select("weekday, open_time, close_time, slot_minutes, capacity"),
    db.from("settings").select("key, value").in("key", ["min_advance_hours", "horizon_days", "availability_status"]),
    db.from("staff").select("user_id, display_name, role").order("display_name"),
    db.from("attentions").select(ATTENTION_SELECT).order("start_at", { ascending: true }).limit(5000),
    db.from("tasks").select(TASK_SELECT).or(`status.in.(pendiente,en_proceso),updated_at.gte.${since}`).order("due_at", { ascending: true, nullsFirst: false }).limit(1000),
    db.from("notifications").select(NOTIF_SELECT).order("created_at", { ascending: false }).limit(50),
    db.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    db.auth.getSession(),
  ]);
  // 42703 = columna `role` inexistente (migración 0008 pendiente): se relee sin rol.
  const teamQ = teamQ0.error?.code === "42703" ? await db.from("staff").select("user_id, display_name").order("display_name") : teamQ0;
  // Tareas: tabla inexistente (0008 pendiente) -> el resto del Admin sigue funcionando.
  const tasksMissing = !!taskQ.error && (taskQ.error.code === "42P01" || taskQ.error.code === "PGRST205");
  if (taskQ.error && !tasksMissing) throw taskQ.error;
  if (notifQ.error && !tasksMissing) throw notifQ.error;
  // 42P01 / PGRST205 = tabla inexistente (migración 0007 pendiente): el resto del Admin sigue funcionando.
  const attMissing = !!attQ.error && (attQ.error.code === "42P01" || attQ.error.code === "PGRST205");
  if (attQ.error && !attMissing) throw attQ.error;
  // 42703 = columna inexistente (migración 0006 pendiente): se relee sin responsable.
  const appts = apptsFirst.error?.code === "42703" ? await apptQuery(APPT_SELECT_BASE) : apptsFirst;
  // 42703 = columna inexistente: migraciones 0009 y/o 0008 pendientes; se relee con menos columnas.
  let quotes = quotesFirst;
  if (quotes.error?.code === "42703") quotes = await quoteQuery(QUOTE_SELECT_0008);
  if (quotes.error?.code === "42703") quotes = await quoteQuery(QUOTE_SELECT_BASE);
  for (const q of [appts, blocks, quotes, rulesQ, settingsQ]) if (q.error) throw q.error;
  // Sin la migración 0006 el personal solo ve su propia fila: con menos de 2 personas no se ofrece asignar.
  const staffRows = teamQ.error ? [] : (teamQ.data ?? []);
  const team: TeamMember[] = staffRows.length >= 2 ? staffRows.map((m) => ({ id: m.user_id as string, name: m.display_name as string })) : [];

  const settings = Object.fromEntries((settingsQ.data ?? []).map((s) => [s.key as string, s.value as unknown]));
  const rows = rulesQ.data ?? [];
  const weekly: AdminRules["weekly"] = {};
  for (const r of rows) weekly[r.weekday as number] = { open: hm(r.open_time), close: hm(r.close_time) };
  const rules: AdminRules = {
    ...BASE_RULES,
    slotMinutes: rows[0]?.slot_minutes ?? BASE_RULES.slotMinutes,
    horizonDays: typeof settings.horizon_days === "number" ? settings.horizon_days : BASE_RULES.horizonDays,
    weekly,
  };
  const status = settings.availability_status as { confirmed_by_business?: boolean } | undefined;

  const quoteRows = (quotes.data ?? []) as unknown as QuoteRow[];
  const urls = await signPhotoUrls(db, quoteRows.flatMap((q) => (q.photos ?? []).map((p) => p.storage_path)));

  return {
    appointments: ((appts.data ?? []) as unknown as ApptRow[]).map(mapAppointment),
    blocks: (blocks.data ?? []).map((b): TimeBlock => ({ id: b.id, date: b.slot_date, time: b.slot_time ? hm(b.slot_time) : null, reason: b.reason ?? undefined })),
    quotes: quoteRows.map((q) => mapQuote(q, urls)),
    rules,
    team,
    attentions: attMissing ? [] : ((attQ.data ?? []) as unknown as AttentionRow[]).map(mapAttention),
    attentionsReady: !attMissing,
    tasks: tasksMissing ? [] : ((taskQ.data ?? []) as unknown as TaskRow[]).map(mapTask),
    notifications: tasksMissing ? [] : ((notifQ.data ?? []) as unknown as NotificationRow[]).map(mapNotification),
    unreadCount: tasksMissing ? 0 : (unreadQ.count ?? 0),
    tasksReady: !tasksMissing,
    me: (() => {
      const id = sessionQ.data.session?.user.id;
      if (!id) return null;
      const row = (teamQ.data ?? []).find((m) => m.user_id === id) as { role?: string } | undefined;
      return { id, role: row?.role === "worker" ? "worker" : "owner" };
    })(),
    testRules: rows.length > 0 && status?.confirmed_by_business !== true,
  };
}

// ---------------------------------------------------------------- almacén compartido (una sola lectura para todas las pantallas)
export type LiveState = { ready: boolean; error: boolean; /** La sesión venció: hay que entrar de nuevo. */ expired: boolean; data: AdminSnapshot | null };
let state: LiveState = { ready: false, error: false, expired: false, data: null };
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let inflight: Promise<void> | null = null;
const POLL_MS = 30_000;

const emit = (next: LiveState) => {
  state = next;
  listeners.forEach((l) => l());
};

/** JWT vencido o sin sesión (PostgREST 401 / PGRST301 / JWT expired). */
export function isAuthExpired(e: unknown): boolean {
  const x = e as { code?: string; status?: number; message?: string } | null;
  return !!x && (x.status === 401 || x.code === "PGRST301" || x.code === "PGRST303" || /jwt|not authenticated/i.test(x.message ?? ""));
}

export function refreshAdminData(): Promise<void> {
  if (inflight) return inflight;
  inflight = fetchAdminSnapshot(createSupabaseBrowserClient())
    .then((data) => emit({ ready: true, error: false, expired: false, data }))
    .catch((e) => emit({ ...state, ready: true, error: true, expired: isAuthExpired(e) })) // se conserva lo último que se vio
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

const onVisible = () => {
  if (document.visibilityState === "visible") void refreshAdminData();
};

export function subscribeAdmin(cb: () => void): () => void {
  listeners.add(cb);
  if (listeners.size === 1) {
    void refreshAdminData();
    timer = setInterval(() => document.visibilityState === "visible" && void refreshAdminData(), POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0) {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    }
  };
}
export const getAdminState = () => state;
export const SERVER_STATE: LiveState = { ready: false, error: false, expired: false, data: null };

// ---------------------------------------------------------------- acciones
const SAVE_ERROR = "No se pudo guardar. Revisa tu conexión e intenta de nuevo.";

function toApiError(e: { code?: string; message?: string }): HoApiError {
  const m = e.message ?? "";
  if (e.code === "23505" && m.includes("attentions_one_active_per_quote")) return new HoApiError("already_scheduled", "Esta cotización ya tiene una atención vigente.");
  if ((e.code === "23505" && m.includes("appointments_one_active_per_slot")) || (e.code === "P0001" && m.includes("Hora bloqueada"))) {
    return new HoApiError("slot_taken", "Esa hora no está libre.");
  }
  if (e.code === "42501" || (e.code === "P0001" && m.includes("Solo puedes cambiar el estado"))) return new HoApiError("forbidden", "No tienes permiso para hacer ese cambio.");
  if (e.code === "23503") return new HoApiError("invalid", "Hay un dato que ya no existe (por ejemplo, una persona o cotización). Actualiza e intenta de nuevo.");
  return new HoApiError("unavailable", SAVE_ERROR);
}

type ErrBody = { error?: { code?: string; message?: string; fields?: Record<string, string> } };

/** Llama a una ruta /api/admin (misma sesión por cookies). Convierte los rechazos en HoApiError con los mensajes por campo. */
async function adminFetch<T>(url: string, method: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method, cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new HoApiError("unavailable", SAVE_ERROR); // sin conexión
  }
  const json = (await res.json().catch(() => null)) as (T & ErrBody) | null;
  if (res.status === 401) void refreshAdminData(); // sesión vencida: el shell muestra "Tu sesión venció"
  if (!res.ok || !json) {
    const e = json?.error;
    throw new HoApiError(res.status >= 500 || res.status === 401 ? "unavailable" : "invalid", e?.message ?? SAVE_ERROR, e?.fields);
  }
  return json;
}

const draftBody = ({ photos: _photos, ...rest }: ManualQuoteDraft) => {
  void _photos;
  return rest;
};

/** Dependencias de las acciones (inyectables para probarlas con cualquier sesión). */
export type LiveAdminDeps = {
  db: () => SupabaseClient;
  /** Último estado conocido del Admin (lo usa "cambiar hora" para validar contra la agenda). */
  snapshot: () => Promise<AdminSnapshot | null>;
  /** Se llama después de cada escritura exitosa (en la app: vuelve a leer los datos). */
  after: () => Promise<void>;
};

export function createLiveAdminApi({ db, snapshot, after }: LiveAdminDeps): HoAdminApi {
  /** Ejecuta una escritura. `expectRows`: si no tocó ninguna fila (p. ej. RLS la bloqueó) se trata como fallo, no como éxito. */
  async function write(op: PromiseLike<{ error: { code?: string; message?: string } | null; data: unknown }>, expectRows = true) {
    let res;
    try {
      res = await op;
    } catch {
      throw new HoApiError("unavailable", SAVE_ERROR); // sin conexión
    }
    if (res.error) {
      if (isAuthExpired(res.error)) void refreshAdminData(); // muestra el aviso de sesión vencida
      throw toApiError(res.error);
    }
    if (expectRows && Array.isArray(res.data) && res.data.length === 0) throw new HoApiError("unavailable", SAVE_ERROR);
    await after();
  }

  /** Cambia una atención solo si nadie la modificó antes (updated_at): si otra sesión se adelantó, avisa en vez de pisar. */
  async function writeVersioned(table: "attentions" | "tasks", id: string, row: Record<string, unknown>, expectedUpdatedAt?: string) {
    let q = db().from(table).update(row).eq("id", id);
    if (expectedUpdatedAt) q = q.eq("updated_at", expectedUpdatedAt);
    let res;
    try {
      res = await q.select("id");
    } catch {
      throw new HoApiError("unavailable", SAVE_ERROR);
    }
    if (res.error) {
      if (isAuthExpired(res.error)) void refreshAdminData();
      throw toApiError(res.error);
    }
    if ((res.data ?? []).length === 0) {
      void after().catch(() => {});
      throw new HoApiError("conflict", "Esto cambió en otra sesión. Revisa los datos y vuelve a intentar.");
    }
    await after();
  }

  return {
    async setAppointmentStatus(id, status) {
      await write(db().from("appointments").update({ status }).eq("id", id).select("id"));
    },

    async completeAppointment(id, info) {
      await write(
        db()
          .from("appointments")
          .update({ status: "completada", work_done: info.workDone ? info.workDone.slice(0, 2000) : null, km: info.km ?? null })
          .eq("id", id)
          .select("id"),
      );
    },

    async rescheduleAppointment(id, date, time) {
      const d = await snapshot();
      if (!d) throw new HoApiError("unavailable", SAVE_ERROR);
      // Desde el Admin no aplica la anticipación mínima (H&O puede mover una hora para hoy mismo).
      const av = computeAvailability({
        rules: { ...d.rules, minAdvanceHours: 0 },
        blocks: d.blocks,
        appointments: d.appointments.filter((a) => a.id !== id),
        now: nowInZone(bookingRules.timezone),
      });
      if (!av[date]?.includes(time)) throw new HoApiError("slot_taken", "Esa hora no está libre.");
      await write(db().from("appointments").update({ slot_date: date, slot_time: time }).eq("id", id).select("id"));
    },

    async blockSlot(date, time) {
      const client = db();
      const { data } = await client.auth.getSession();
      const res = await client.from("time_blocks").insert({ slot_date: date, slot_time: time, created_by: data.session?.user.id ?? null });
      if (res.error && res.error.code !== "23505") throw toApiError(res.error); // ya estaba bloqueada: no es un error
      await after();
    },

    async unblock(id) {
      await write(db().from("time_blocks").delete().eq("id", id).select("id"), false); // si ya no existe, queda igual de desbloqueada
    },

    async assignAppointment(id, memberId) {
      await write(db().from("appointments").update({ assigned_to: memberId }).eq("id", id).select("id"));
    },

    async createAttention(input) {
      const client = db();
      const { data } = await client.auth.getSession();
      await write(
        client.from("attentions").insert({
          quote_id: input.quoteId, start_at: input.startAt, end_at: input.endAt,
          notes: input.notes ? input.notes.slice(0, 2000) : null, assigned_to: input.assignedTo ?? null, created_by: data.session?.user.id ?? null,
        }).select("id"),
      );
    },

    async updateAttention(id, patch, expectedUpdatedAt) {
      const row: Record<string, unknown> = {};
      if (patch.startAt !== undefined) row.start_at = patch.startAt;
      if (patch.endAt !== undefined) row.end_at = patch.endAt;
      if (patch.notes !== undefined) row.notes = patch.notes ? patch.notes.slice(0, 2000) : null;
      if (patch.assignedTo !== undefined) row.assigned_to = patch.assignedTo;
      await writeVersioned("attentions", id, row, expectedUpdatedAt);
    },

    async setAttentionStatus(id, status, expectedUpdatedAt) {
      await writeVersioned("attentions", id, { status }, expectedUpdatedAt);
    },

    async createTask(input) {
      await write(
        db().rpc("create_task", {
          p_title: input.title.trim(), p_description: input.description?.trim() || null, p_due_at: input.dueAt ?? null, p_address: input.address?.trim() || null,
          p_priority: input.priority, p_reminder_offsets: input.reminderOffsets, p_quote_id: input.quoteId ?? null, p_attention_id: input.attentionId ?? null, p_assignees: input.assignees,
        }) as never,
        false,
      );
    },

    async updateTask(id, patch, expectedUpdatedAt) {
      const row: Record<string, unknown> = {};
      if (patch.title !== undefined) row.title = patch.title.trim();
      if (patch.description !== undefined) row.description = patch.description?.trim() || null;
      if (patch.dueAt !== undefined) row.due_at = patch.dueAt;
      if (patch.address !== undefined) row.address = patch.address?.trim() || null;
      if (patch.priority !== undefined) row.priority = patch.priority;
      if (patch.reminderOffsets !== undefined) row.reminder_offsets = patch.reminderOffsets;
      if (patch.quoteId !== undefined) row.quote_id = patch.quoteId;
      if (patch.attentionId !== undefined) row.attention_id = patch.attentionId;
      if (Object.keys(row).length) await writeVersioned("tasks", id, row, expectedUpdatedAt);
      if (patch.assignees !== undefined) await write(db().rpc("set_task_assignees", { p_task: id, p_assignees: patch.assignees }) as never, false);
    },

    async setTaskStatus(id, status, expectedUpdatedAt) {
      await writeVersioned("tasks", id, { status }, expectedUpdatedAt);
    },

    async markNotificationsRead(ids) {
      const q = db().from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
      await write((ids === "all" ? q : q.in("id", ids)).select("id"), false);
    },

    // La persona sale de la sesión dentro de la función SQL (RLS + is_staff()); el navegador no puede elegirla ni pisar a otra acción.
    async quoteStep(id, action, opts) {
      let res;
      try {
        res = await db().rpc("admin_quote_step", { p_quote_id: id, p_action: action, p_to: opts?.to ?? "en_revision" });
      } catch {
        throw new HoApiError("unavailable", SAVE_ERROR);
      }
      if (res.error) {
        if (isAuthExpired(res.error)) void refreshAdminData();
        if (res.error.code === "P0002") throw new HoApiError("invalid", "No encontramos esta cotización.");
        if (res.error.code === "42501") throw new HoApiError("invalid", "No tienes permiso para cambiar cotizaciones.");
        throw new HoApiError("unavailable", SAVE_ERROR);
      }
      const r = res.data as { outcome: QuoteStepResult["outcome"]; status: QuoteStatus; responded_by_name: string | null; responded_at: string | null; confirmed_by_name: string | null; confirmed_at: string | null };
      await after(); // siempre se relee: si fue un conflicto, la pantalla muestra lo que hizo la otra persona
      return { outcome: r.outcome, status: r.status, respondedBy: r.responded_by_name ?? undefined, respondedAt: r.responded_at ?? undefined, confirmedBy: r.confirmed_by_name ?? undefined, confirmedAt: r.confirmed_at ?? undefined };
    },

    // Registrar y corregir pasan por el servidor (que exige sesión de personal) y por funciones SQL que corren con la sesión de la persona.
    async createManualQuote(requestId, draft) {
      let paths: string[] = [];
      if (draft.photos.length > 0) {
        const blobs = draft.photos.map(dataUrlToBlob);
        const up = await adminFetch<{ uploads: { path: string; signedUrl: string }[] }>("/api/admin/quotes/uploads", "POST", { quoteId: requestId, count: blobs.length });
        await Promise.all(up.uploads.map((u, i) => putPhoto(u.signedUrl, blobs[i])));
        paths = up.uploads.map((u) => u.path);
      }
      const r = await adminFetch<{ id: string; code: string; created: boolean }>("/api/admin/quotes", "POST", { ...draftBody(draft), quoteId: requestId, paths });
      await after();
      return r;
    },

    async updateQuote(id, draft) {
      await adminFetch("/api/admin/quotes/" + encodeURIComponent(id), "PATCH", draftBody(draft));
      await after();
    },
  };
}

export const liveAdminApi: HoAdminApi = createLiveAdminApi({
  db: createSupabaseBrowserClient,
  snapshot: async () => {
    if (!state.data) await refreshAdminData();
    return state.data;
  },
  after: refreshAdminData,
});
