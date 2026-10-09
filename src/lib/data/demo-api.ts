import { bookingRules } from "@/config/booking";
import { computeAvailability } from "../availability";
import { nowInZone } from "../chile-time";
import { normalizePlate, validateAppointmentRequest, validateQuoteRequest } from "../validation";
import { readStore, tryWriteStore } from "./demo-store";
import { HoApiError, type Appointment, type AppointmentRequest, type HoPublicApi, type Quote, type QuoteRequest } from "./types";

// ============================================================================
// DATOS DEMO. Viven solo en este navegador (localStorage). NO son datos reales de H&O
// y NO llegan a Diego ni Cristóbal. Se reemplazan por Supabase en producción.
// ============================================================================

export function newCode(existing: Set<string>, prefix = "HO-", len = 4): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin letras/números confusos
  for (let i = 0; i < 20; i++) {
    let c = prefix;
    for (let j = 0; j < len; j++) c += alphabet[Math.floor(Math.random() * alphabet.length)];
    if (!existing.has(c)) return c;
  }
  return `${prefix}${Date.now().toString(36).toUpperCase().slice(-5)}`;
}

export const demoApi: HoPublicApi = {
  async getAvailability() {
    const s = readStore();
    return computeAvailability({
      rules: bookingRules,
      blocks: s.blocks,
      appointments: s.appointments,
      now: nowInZone(bookingRules.timezone),
    });
  },

  async requestAppointment(input: AppointmentRequest) {
    const errors = validateAppointmentRequest(input);
    if (Object.keys(errors).length) throw new HoApiError("invalid", "Revisa los datos.");

    const s = readStore();
    // Se vuelve a calcular al enviar: otra persona pudo tomar la hora mientras tanto.
    const av = computeAvailability({
      rules: bookingRules,
      blocks: s.blocks,
      appointments: s.appointments,
      now: nowInZone(bookingRules.timezone),
    });
    if (!av[input.date]?.includes(input.time)) {
      throw new HoApiError("slot_taken", "Esa hora ya no está disponible.");
    }

    const appt: Appointment = {
      ...input,
      vehicle: { ...input.vehicle, plate: normalizePlate(input.vehicle.plate) },
      id: crypto.randomUUID(),
      code: newCode(new Set(s.appointments.map((a) => a.code))),
      status: "pendiente",
      createdAt: new Date().toISOString(),
      isDemo: true,
    };
    if (!tryWriteStore({ ...readStore(), appointments: [...readStore().appointments, appt] })) {
      throw new HoApiError("unavailable", "No hay espacio para guardar la demo.");
    }
    return { code: appt.code };
  },

  async requestQuote(input: QuoteRequest) {
    const errors = validateQuoteRequest(input);
    if (Object.keys(errors).length) throw new HoApiError("invalid", "Revisa los datos.");
    const s = readStore();
    const quote: Quote = {
      id: crypto.randomUUID(),
      code: newCode(new Set(s.quotes.map((q) => q.code)), "HO-C", 3),
      status: "nueva",
      serviceId: input.serviceId,
      customer: input.customer,
      vehicle: { brand: input.vehicle.brand, model: input.vehicle.model, plate: input.vehicle.plate ? normalizePlate(input.vehicle.plate) : undefined },
      description: input.description,
      photos: input.photos, // DEMO: data URLs que viven solo en este navegador
      createdAt: new Date().toISOString(),
      isDemo: true,
      source: "web",
    };
    // Con fotos, el almacenamiento local puede llenarse. No se pierde nada en silencio.
    if (!tryWriteStore({ ...s, quotes: [...s.quotes, quote] })) {
      throw new HoApiError("unavailable", "No hay espacio para guardar la demo.");
    }
    return { code: quote.code };
  },
};
