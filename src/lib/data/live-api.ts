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

// ---- fotos de cotización
const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // el bucket también lo impone

export function dataUrlToBlob(dataUrl: string): Blob {
  const m = /^data:image\/jpeg;base64,(.+)$/.exec(dataUrl);
  if (!m) throw new HoApiError("invalid", "Una de las fotos no es válida.");
  const bin = atob(m[1]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (bytes.length > MAX_PHOTO_BYTES) throw new HoApiError("invalid", "Una de las fotos pesa demasiado.");
  return new Blob([bytes], { type: "image/jpeg" });
}

/** Sube un JPEG con su URL firmada (mismo formato que usa supabase-js). Falla si el almacenamiento lo rechaza. */
export async function putPhoto(signedUrl: string, blob: Blob): Promise<void> {
  const form = new FormData();
  form.append("cacheControl", "3600");
  form.append("", blob);
  let res: Response;
  try {
    // La URL firmada ya autoriza esta subida (un archivo, una ruta); no hace falta ninguna clave en el navegador.
    res = await fetch(signedUrl, { method: "PUT", body: form, headers: { "x-upsert": "false" } });
  } catch {
    throw new HoApiError("unavailable", "Sin conexión con el servidor.");
  }
  if (!res.ok) throw new HoApiError(res.status >= 500 ? "unavailable" : "invalid", "No se pudo subir una foto.");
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

  /**
   * Cotizar con fotos, en 3 pasos (ninguna cotización existe hasta el último):
   *  1) POST /api/quotes/uploads  -> URLs firmadas de subida (una por foto) al bucket PRIVADO.
   *  2) PUT de cada JPEG directo al almacenamiento con su URL firmada.
   *  3) POST /api/quotes          -> el servidor verifica los archivos y guarda la cotización con sus fotos.
   * Si algo falla antes del paso 3 no queda ninguna cotización.
   */
  async requestQuote(input: QuoteRequest) {
    const blobs = input.photos.map(dataUrlToBlob);
    let quoteId: string | undefined;
    let paths: string[] = [];
    if (blobs.length > 0) {
      const up = await call<{ quoteId: string; uploads: { path: string; signedUrl: string }[] }>("/api/quotes/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: blobs.length }),
      });
      await Promise.all(up.uploads.map((u, i) => putPhoto(u.signedUrl, blobs[i])));
      quoteId = up.quoteId;
      paths = up.uploads.map((u) => u.path);
    }
    const { photos: _photos, ...rest } = input;
    void _photos;
    return call<{ code: string }>("/api/quotes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...rest, quoteId, paths }),
    });
  },
};
