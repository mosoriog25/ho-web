import type { ServiceId } from "@/config/services";
import type { ManualQuoteInput, QuoteSource } from "../manual-quote";

export type AppointmentStatus = "pendiente" | "confirmada" | "en_servicio" | "completada" | "cancelada";

export type Vehicle = {
  plate: string; // normalizada: MAYÚSCULAS sin espacios ni guiones
  brand: string;
  model: string;
  year?: number;
};

export type CustomerInput = {
  name: string;
  phone: string;
  email?: string;
};

export type AppointmentRequest = {
  serviceId: ServiceId;
  vehicle: Vehicle;
  customer: CustomerInput;
  date: string; // YYYY-MM-DD, hora de Chile
  time: string; // HH:MM, hora de Chile
  comment?: string;
  /** Trampa para bots (honeypot): campo oculto que una persona nunca llena. Solo lo envía el cliente live. */
  website?: string;
};

export type Appointment = AppointmentRequest & {
  id: string;
  code: string; // referencia corta para el cliente, ej. HO-7K2M
  status: AppointmentStatus;
  createdAt: string; // ISO
  /** Responsable (id de un TeamMember). undefined = sin responsable. */
  assignedTo?: string;
  workDone?: string; // al terminar el trabajo (historial del vehículo)
  km?: number; // kilometraje informado al terminar
  isDemo?: boolean;
};

/** Persona del equipo que puede quedar a cargo de un trabajo (live: fila de public.staff; demo: Diego y Cristóbal). */
export type TeamMember = { id: string; name: string };

export type QuoteStatus = "nueva" | "en_revision" | "respondida" | "confirmada";
/** Acciones de seguimiento de una cotización (ver admin_quote_step en la migración 0009). */
export type QuoteStepAction = "review" | "unreview" | "respond" | "confirm" | "unconfirm" | "reopen";
export type QuoteStepResult = { outcome: "ok" | "already" | "conflict"; status: QuoteStatus; respondedBy?: string; respondedAt?: string; confirmedBy?: string; confirmedAt?: string };

export type QuoteRequest = {
  serviceId: ServiceId;
  customer: CustomerInput;
  vehicle: { brand: string; model: string; plate?: string };
  description: string;
  /** Fotos ya comprimidas en el navegador (data URLs JPEG). Live: el cliente las sube al bucket privado con URLs firmadas. */
  photos: string[];
  /** Trampa para bots (honeypot): campo oculto que una persona nunca llena. Solo lo envía el cliente live. */
  website?: string;
};

export type Quote = {
  id: string;
  code: string;
  status: QuoteStatus;
  /** Un servicio de src/config/services.ts, o "otro" (cotización registrada a mano sin servicio definido). */
  serviceId: ServiceId | "otro";
  customer: CustomerInput;
  vehicle?: Partial<Vehicle>;
  description: string;
  photos: string[]; // URLs firmadas (en producción, bucket privado). Vacío en demo.
  createdAt: string;
  isDemo?: boolean;
  /** De dónde llegó: la web o una consulta registrada a mano. */
  source: QuoteSource;
  /** Quién la registró (id de staff). Solo las registradas a mano. */
  createdBy?: string;
  /** Responsable (id de staff). */
  assignedTo?: string;
  internalNote?: string;
  /** Monto estimado en pesos chilenos. */
  estimatedAmount?: number;
  /** Nombre completo de quien la marcó como respondida (de la sesión) y cuándo. Sin dato en cotizaciones antiguas. */
  respondedBy?: string;
  respondedAt?: string;
  /** Nombre completo de quien la confirmó y cuándo. */
  confirmedBy?: string;
  confirmedAt?: string;
};

/** Cotización que el personal registra o corrige a mano. `photos` son data URLs JPEG ya comprimidas (solo al crear). */
export type ManualQuoteDraft = ManualQuoteInput & { photos: string[] };
// ---------------------------------------------------------------- Agenda de Atenciones (solo Admin)
export type AttentionStatus = "pendiente" | "confirmada" | "en_proceso" | "finalizada" | "cancelada";

/** Atención programada a partir de una cotización. startAt/endAt son instantes ISO (UTC); el Admin los muestra en America/Santiago. */
export type Attention = {
  id: string;
  quoteId: string;
  startAt: string;
  endAt: string;
  status: AttentionStatus;
  notes?: string;
  assignedTo?: string;
  createdAt: string;
  updatedAt: string;
};

export type AttentionInput = { quoteId: string; startAt: string; endAt: string; notes?: string; assignedTo?: string | null };
export type AttentionPatch = { startAt?: string; endAt?: string; notes?: string | null; assignedTo?: string | null };

// ---------------------------------------------------------------- Tareas y notificaciones internas (solo Admin)
export type TaskStatus = "pendiente" | "en_proceso" | "completada" | "cancelada";
export type TaskPriority = "baja" | "normal" | "alta" | "urgente";
/** Minutos antes de la hora de la tarea: 1440 = 24 h, 60 = 1 h, 0 = al momento. */
export type ReminderOffset = 1440 | 60 | 0;
export type StaffRole = "owner" | "worker";

export type Task = {
  id: string;
  title: string;
  description?: string;
  dueAt?: string; // instante ISO (UTC); se muestra en America/Santiago. Sin fecha = sin recordatorios
  address?: string;
  priority: TaskPriority;
  status: TaskStatus;
  reminderOffsets: ReminderOffset[];
  quoteId?: string;
  attentionId?: string;
  assignees: string[]; // ids de TeamMember
  createdBy?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
  /** Solo demo: cuándo empezaron a contar los recordatorios y cuándo se asignó cada persona (en live lo lleva la base). */
  remindersFrom?: string;
  assignedAt?: Record<string, string>;
};

export type TaskInput = {
  title: string;
  description?: string;
  dueAt?: string | null;
  address?: string;
  priority: TaskPriority;
  reminderOffsets: ReminderOffset[];
  quoteId?: string | null;
  attentionId?: string | null;
  assignees: string[];
};
export type TaskPatch = Partial<TaskInput>;

export type AppNotification = {
  id: string;
  kind: "task_assigned" | "task_reminder";
  taskId?: string;
  title: string;
  body?: string;
  createdAt: string;
  readAt?: string;
  /** Solo demo (en live RLS entrega únicamente las propias). */
  userId?: string;
  dedupeKey?: string;
};

export type TimeBlock = {
  id: string;
  date: string;
  time: string | null; // null = día completo bloqueado
  reason?: string;
};

// Horas libres por día, ya filtradas por reglas, bloqueos, reservas y anticipación mínima.
export type Availability = Record<string, string[]>;

export type ApiErrorCode = "slot_taken" | "already_scheduled" | "conflict" | "forbidden" | "invalid" | "unavailable" | "too_many" | "unknown";
export class HoApiError extends Error {
  code: ApiErrorCode;
  /** Mensajes por campo cuando el servidor rechaza datos (formulario). */
  fields?: Record<string, string>;
  constructor(code: ApiErrorCode, message: string, fields?: Record<string, string>) {
    super(message);
    this.code = code;
    this.fields = fields;
  }
}

/**
 * Contrato de datos PÚBLICO (lo que usa la web de clientes).
 * Hoy lo implementa demo-api (localStorage). En producción lo implementará un cliente
 * HTTP que llama a rutas del servidor (/api/...) respaldadas por Supabase.
 * El resto del código solo depende de esta interfaz.
 */
export interface HoPublicApi {
  getAvailability(): Promise<Availability>;
  /** Aviso opcional sobre las horas mostradas (live: "horarios de prueba, no confirmados por H&O"). */
  getAvailabilityNotice?(): Promise<string | null>;
  requestAppointment(input: AppointmentRequest): Promise<{ code: string }>;
  requestQuote(input: QuoteRequest): Promise<{ code: string }>;
}

export type DaySlotRow = {
  time: string;
  state: "free" | "blocked" | "booked";
  appointment?: Appointment;
  block?: TimeBlock;
};

export type DaySchedule = {
  date: string;
  closed: boolean; // sin reglas de atención ese día
  dayBlock?: TimeBlock; // día completo bloqueado
  rows: DaySlotRow[];
};

/** Contrato de datos del ADMIN. Hoy: demo (localStorage). Mañana: Supabase con sesión de personal. */
export interface HoAdminApi {
  setAppointmentStatus(id: string, status: AppointmentStatus): Promise<void>;
  completeAppointment(id: string, info: { workDone?: string; km?: number }): Promise<void>;
  rescheduleAppointment(id: string, date: string, time: string): Promise<void>;
  blockSlot(date: string, time: string | null): Promise<void>;
  unblock(id: string): Promise<void>;
  /**
   * Cambia el estado de una cotización o registra quién respondió/confirmó. Live: la función SQL toma a la persona de la SESIÓN
   * (`actor` se ignora). Demo: `actor` es quien usa el Admin. Si otra persona ya hizo lo mismo, devuelve 'already' o 'conflict'
   * sin sobrescribir.
   */
  quoteStep(id: string, action: QuoteStepAction, opts?: { actor?: string; to?: "nueva" | "en_revision" }): Promise<QuoteStepResult>;
  /** Registra una cotización recibida fuera de la web. `requestId` hace idempotente el guardado (doble toque, reintentos). */
  createManualQuote(requestId: string, draft: ManualQuoteDraft): Promise<{ id: string; code: string; created: boolean }>;
  /** Completa o corrige los datos de una cotización (web o manual). */
  updateQuote(id: string, draft: ManualQuoteDraft): Promise<void>;
  /** Asigna (o quita con null) al responsable de un trabajo. */
  assignAppointment(id: string, memberId: string | null): Promise<void>;

  // --- Agenda de Atenciones (cotización -> atención). Nunca resuelven antes de que el servidor confirme.
  createAttention(input: AttentionInput): Promise<void>;
  /** `expectedUpdatedAt`: si otra sesión la cambió después, falla con "conflict" en vez de pisar el cambio. */
  updateAttention(id: string, patch: AttentionPatch, expectedUpdatedAt?: string): Promise<void>;
  setAttentionStatus(id: string, status: AttentionStatus, expectedUpdatedAt?: string): Promise<void>;

  // --- Tareas y notificaciones
  createTask(input: TaskInput): Promise<void>;
  updateTask(id: string, patch: TaskPatch, expectedUpdatedAt?: string): Promise<void>;
  setTaskStatus(id: string, status: TaskStatus, expectedUpdatedAt?: string): Promise<void>;
  /** Marca como leídas las indicadas, o todas las no leídas con "all". */
  markNotificationsRead(ids: string[] | "all"): Promise<void>;
}
