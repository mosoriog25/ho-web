import { bookingRules } from "@/config/booking";
import { computeAvailability } from "../availability";
import { nowInZone } from "../chile-time";
import { normalizePlate, validateAppointmentRequest } from "../validation";
import { HoApiError, type Appointment, type AppointmentRequest, type HoPublicApi, type TimeBlock } from "./types";

// ============================================================================
// DATOS DEMO. Viven solo en este navegador (localStorage). NO son datos reales de H&O
// y NO llegan a Diego ni Cristóbal. Se reemplazan por Supabase en producción.
// ============================================================================

const KEY = "ho-demo-v1";

type Store = { appointments: Appointment[]; blocks: TimeBlock[] };

function read(): Store {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Store;
  } catch {
    /* almacenamiento no disponible (modo privado, etc.) */
  }
  return { appointments: [], blocks: [] };
}

function write(s: Store) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* sin persistencia: la demo sigue funcionando en memoria de esta visita */
  }
}

function newCode(existing: Set<string>): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin letras/números confusos
  for (let i = 0; i < 20; i++) {
    let c = "HO-";
    for (let j = 0; j < 4; j++) c += alphabet[Math.floor(Math.random() * alphabet.length)];
    if (!existing.has(c)) return c;
  }
  return `HO-${Date.now().toString(36).toUpperCase().slice(-5)}`;
}

export const demoApi: HoPublicApi = {
  async getAvailability() {
    const s = read();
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

    const s = read();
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
    write({ ...s, appointments: [...s.appointments, appt] });
    return { code: appt.code };
  },
};
