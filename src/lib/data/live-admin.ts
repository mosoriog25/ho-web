import type { SupabaseClient } from "@supabase/supabase-js";
import { bookingRules, type BookingRules } from "@/config/booking";
import type { ServiceId } from "@/config/services";
import { computeAvailability } from "../availability";
import { addDays, nowInZone } from "../chile-time";
import { formatPhoneDisplay } from "../phone";
import { createSupabaseBrowserClient } from "../supabase/client";
import type { Store } from "./demo-store";
import { HoApiError, type Appointment, type AppointmentStatus, type HoAdminApi, type Quote, type QuoteStatus, type TeamMember, type TimeBlock } from "./types";

// ============================================================================
// ADMIN LIVE. Todo se hace en el NAVEGADOR con la sesión del personal (clave anon + JWT del usuario): quien manda es RLS
// (is_staff()). No se usa la service role aquí. Las restricciones de la base (índice único de doble reserva, trigger de
// horas bloqueadas) son la última palabra; la validación de este archivo solo da mensajes más claros.
// ============================================================================

export type AdminRules = Pick<BookingRules, "slotMinutes" | "capacityPerSlot" | "minAdvanceHours" | "horizonDays" | "weekly">;
export type AdminSnapshot = Store & { rules: AdminRules; testRules: boolean; team: TeamMember[] };

const hm = (t: string) => t.slice(0, 5); // "09:00:00" -> "09:00"
const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
const BASE_RULES: AdminRules = { slotMinutes: bookingRules.slotMinutes, capacityPerSlot: 1, minAdvanceHours: 0, horizonDays: 30, weekly: {} };

type CustomerRow = { name: string; phone: string; email: string | null };
type VehicleRow = { plate: string; brand: string; model: string; year: number | null };

const APPT_SELECT_BASE =
  "id, code, status, service_id, slot_date, slot_time, comment, work_done, km, created_at, customer:customers(name, phone, email), vehicle:vehicles(plate, brand, model, year)";
// assigned_to existe desde la migración 0006; si aún no se ejecutó, el Admin sigue funcionando sin responsable.
const APPT_SELECT = `${APPT_SELECT_BASE}, assigned_to`;
const QUOTE_SELECT =
  "id, code, status, service_id, description, vehicle_brand, vehicle_model, vehicle_plate, created_at, customer:customers(name, phone, email), photos:quote_photos(storage_path, created_at)";

type ApptRow = {
  id: string; code: string; status: AppointmentStatus; service_id: string; slot_date: string; slot_time: string;
  comment: string | null; work_done: string | null; km: number | null; created_at: string; assigned_to?: string | null;
  customer: CustomerRow | CustomerRow[] | null; vehicle: VehicleRow | VehicleRow[] | null;
};
type QuoteRow = {
  id: string; code: string; status: QuoteStatus; service_id: string; description: string; vehicle_brand: string; vehicle_model: string;
  vehicle_plate: string | null; created_at: string; customer: CustomerRow | CustomerRow[] | null;
  photos: { storage_path: string; created_at: string }[] | null;
};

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
    vehicle: { brand: r.vehicle_brand, model: r.vehicle_model, plate: r.vehicle_plate ?? undefined },
    description: r.description,
    photos,
    createdAt: r.created_at,
  };
}

/** Lee todo lo que necesita el Admin. Recibe el cliente para poder probarse con cualquier sesión. */
export async function fetchAdminSnapshot(db: SupabaseClient): Promise<AdminSnapshot> {
  const today = nowInZone(bookingRules.timezone).date;
  const apptQuery = (cols: string) => db.from("appointments").select(cols).order("slot_date", { ascending: false }).order("slot_time", { ascending: false }).limit(1000);
  const [apptsFirst, blocks, quotes, rulesQ, settingsQ, teamQ] = await Promise.all([
    apptQuery(APPT_SELECT),
    db.from("time_blocks").select("id, slot_date, slot_time, reason").gte("slot_date", addDays(today, -30)),
    db.from("quotes").select(QUOTE_SELECT).order("created_at", { ascending: false }).limit(500),
    db.from("availability_rules").select("weekday, open_time, close_time, slot_minutes, capacity"),
    db.from("settings").select("key, value").in("key", ["min_advance_hours", "horizon_days", "availability_status"]),
    db.from("staff").select("user_id, display_name").order("display_name"),
  ]);
  // 42703 = columna inexistente (migración 0006 pendiente): se relee sin responsable.
  const appts = apptsFirst.error?.code === "42703" ? await apptQuery(APPT_SELECT_BASE) : apptsFirst;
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
  if ((e.code === "23505" && m.includes("appointments_one_active_per_slot")) || (e.code === "P0001" && m.includes("Hora bloqueada"))) {
    return new HoApiError("slot_taken", "Esa hora no está libre.");
  }
  return new HoApiError("unavailable", SAVE_ERROR);
}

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

    async setQuoteStatus(id, status) {
      await write(db().from("quotes").update({ status }).eq("id", id).select("id"));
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
