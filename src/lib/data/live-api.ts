import { HoApiError, type Availability, type ApiErrorCode, type AppointmentRequest, type HoPublicApi, type QuoteRequest } from "./types";

// Cliente del modo LIVE: solo habla con las rutas /api del propio sitio. No conoce Supabase ni ninguna clave.

type ErrorBody = { error?: { code?: string; message?: string } };
const KNOWN: ApiErrorCode[] = ["slot_taken", "invalid", "unavailable", "too_many"];

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store", ...init });
  } catch {
    throw new HoApiError("unavailable", "Sin conexión con el servidor."); // red caída
  }
  const body = (await res.json().catch(() => null)) as (T & ErrorBody) | null;
  if (!res.ok || !body) {
    const code = body?.error?.code as ApiErrorCode | undefined;
    throw new HoApiError(code && KNOWN.includes(code) ? code : res.status >= 500 ? "unavailable" : "unknown", body?.error?.message ?? "No se pudo completar la operación.");
  }
  return body;
}

type AvailabilityResponse = { availability: Availability; testRules: boolean };

// getAvailability y getAvailabilityNotice comparten una sola consulta (ventana corta) para no pedir lo mismo dos veces.
let shared: { at: number; promise: Promise<AvailabilityResponse> } | null = null;
function loadAvailability(): Promise<AvailabilityResponse> {
  if (!shared || Date.now() - shared.at > 2000) {
    const promise = call<AvailabilityResponse>("/api/availability");
    shared = { at: Date.now(), promise };
    promise.catch(() => {
      if (shared?.promise === promise) shared = null;
    });
  }
  return shared.promise;
}

export const liveApi: HoPublicApi = {
  async getAvailability() {
    return (await loadAvailability()).availability;
  },

  async getAvailabilityNotice() {
    const r = await loadAvailability();
    return r.testRules ? "Horarios de prueba: todavía no están confirmados por H&O." : null;
  },

  async requestAppointment(input: AppointmentRequest) {
    shared = null; // después de pedir una hora, la disponibilidad cambió
    return call<{ code: string }>("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  },

  async requestQuote(_input: QuoteRequest): Promise<{ code: string }> {
    void _input;
    // Cotizar con fotos se conecta en G4. Hasta entonces /cotizar no se ofrece en live.
    throw new HoApiError("unavailable", "Cotizar con fotos todavía no está disponible.");
  },
};
