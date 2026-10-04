import "server-only";
import { serviceById } from "@/config/services";
import type { AppointmentRequest } from "@/lib/data/types";
import { customerKey } from "@/lib/phone";
import { normalizePlate, validateAppointmentRequest, type FieldErrors } from "@/lib/validation";

// Validación del cuerpo de POST /api/appointments. Nada de lo que llega del navegador es confiable:
// se exige forma y tipos exactos, se recortan largos y se reutiliza la validación compartida de la web.

const str = (v: unknown, max: number): string | null => (typeof v === "string" && v.length <= max ? v : null);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export type ParsedAppointment = {
  request: AppointmentRequest;
  honeypot: string;
  db: { phone: string; plate: string; email: string; comment: string; year: number | null };
};

export function parseAppointmentBody(raw: unknown): { ok: true; value: ParsedAppointment } | { ok: false; fields: FieldErrors } {
  const bad: FieldErrors = { form: "Revisa los datos e inténtalo de nuevo." };
  if (!isObj(raw) || !isObj(raw.vehicle) || !isObj(raw.customer)) return { ok: false, fields: bad };
  const { vehicle: v, customer: c } = raw;

  const serviceId = str(raw.serviceId, 60);
  const date = str(raw.date, 10);
  const time = str(raw.time, 5);
  const brand = str(v.brand, 60);
  const model = str(v.model, 60);
  const plateRaw = str(v.plate, 20);
  const name = str(c.name, 120);
  const phoneRaw = str(c.phone, 30);
  const email = c.email === undefined || c.email === null ? "" : str(c.email, 254);
  const comment = raw.comment === undefined || raw.comment === null ? "" : str(raw.comment, 500);
  const year = v.year === undefined || v.year === null ? null : typeof v.year === "number" && Number.isInteger(v.year) ? v.year : NaN;
  const honeypot = raw.website === undefined || raw.website === null ? "" : str(raw.website, 200) ?? "x"; // largo raro = sospechoso

  if ([serviceId, date, time, brand, model, plateRaw, name, phoneRaw, email, comment].some((x) => x === null) || Number.isNaN(year)) {
    return { ok: false, fields: bad };
  }

  const request: AppointmentRequest = {
    serviceId: serviceId as AppointmentRequest["serviceId"],
    vehicle: { plate: normalizePlate(plateRaw!), brand: brand!.trim(), model: model!.trim(), year: year ?? undefined },
    customer: { name: name!.trim(), phone: phoneRaw!.trim(), email: email!.trim() || undefined },
    date: date!,
    time: time!,
    comment: comment!.trim() || undefined,
  };
  if (!serviceById(request.serviceId)) return { ok: false, fields: { serviceId: "Elige un servicio." } };

  const fields = validateAppointmentRequest(request);
  const phone = customerKey(request.customer.phone); // solo dígitos, con código de país (igual que la base exige)
  if (!/^[0-9]{8,15}$/.test(phone)) fields.phone = "Escribe un teléfono válido.";
  if (Object.keys(fields).length) return { ok: false, fields };

  return {
    ok: true,
    value: {
      request,
      honeypot,
      db: { phone, plate: request.vehicle.plate, email: request.customer.email ?? "", comment: request.comment ?? "", year },
    },
  };
}
