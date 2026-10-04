import type { ServiceId } from "@/config/services";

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
};

export type Appointment = AppointmentRequest & {
  id: string;
  code: string; // referencia corta para el cliente, ej. HO-7K2M
  status: AppointmentStatus;
  createdAt: string; // ISO
  isDemo?: boolean;
};

export type TimeBlock = {
  id: string;
  date: string;
  time: string | null; // null = día completo bloqueado
  reason?: string;
};

// Horas libres por día, ya filtradas por reglas, bloqueos, reservas y anticipación mínima.
export type Availability = Record<string, string[]>;

export type ApiErrorCode = "slot_taken" | "invalid" | "unavailable" | "unknown";
export class HoApiError extends Error {
  code: ApiErrorCode;
  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.code = code;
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
  requestAppointment(input: AppointmentRequest): Promise<{ code: string }>;
}
