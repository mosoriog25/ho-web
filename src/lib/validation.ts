import { serviceById } from "@/config/services";
import type { AppointmentRequest, QuoteRequest } from "./data/types";

// Validación compartida: la usa el formulario (UX) y la usará el servidor (seguridad real).

export const normalizePlate = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Patentes chilenas: AB1234 (antigua), ABCD12 (actual), ABC12 (moto) y ABC123/AB123 (otros). Se valida de forma tolerante. */
export function isValidPlate(raw: string): boolean {
  const p = normalizePlate(raw);
  return /^[A-Z]{4}\d{2}$/.test(p) || /^[A-Z]{2}\d{4}$/.test(p) || /^[A-Z]{3}\d{2,3}$/.test(p) || /^[A-Z]{2}\d{3}$/.test(p);
}

export const formatPlate = normalizePlate;

export const isValidPhone = (s: string) => {
  const d = s.replace(/\D/g, "");
  return d.length >= 8 && d.length <= 13;
};
export const isValidEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export type FieldErrors = Record<string, string>;

export function validateAppointmentRequest(r: AppointmentRequest): FieldErrors {
  const e: FieldErrors = {};
  const svc = serviceById(r.serviceId);
  if (!svc || !svc.bookable) e.serviceId = "Elige un servicio.";
  if (r.vehicle.brand.trim().length < 2) e.brand = "Escribe la marca del auto.";
  if (r.vehicle.model.trim().length < 1) e.model = "Escribe el modelo del auto.";
  if (!isValidPlate(r.vehicle.plate)) e.plate = "Revisa la patente. Ejemplo: BBCD12.";
  if (r.vehicle.year !== undefined && (r.vehicle.year < 1950 || r.vehicle.year > new Date().getFullYear() + 1)) e.year = "Revisa el año.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !/^\d{2}:\d{2}$/.test(r.time)) e.slot = "Elige un día y una hora.";
  if (r.customer.name.trim().length < 2) e.name = "Escribe tu nombre.";
  if (!isValidPhone(r.customer.phone)) e.phone = "Escribe un teléfono válido.";
  if (r.customer.email && !isValidEmail(r.customer.email)) e.email = "Revisa el correo.";
  if ((r.comment ?? "").length > 500) e.comment = "El comentario es muy largo (máximo 500 letras).";
  return e;
}

export const MAX_QUOTE_PHOTOS = 4;
export const MAX_QUOTE_DESCRIPTION = 1500;

export function validateQuoteRequest(r: QuoteRequest): FieldErrors {
  const e: FieldErrors = {};
  const svc = serviceById(r.serviceId);
  if (!svc || !svc.quotable) e.serviceId = "Elige qué quieres cotizar.";
  if (r.description.trim().length < 5) e.description = "Cuéntanos con unas palabras qué necesitas.";
  if (r.description.length > MAX_QUOTE_DESCRIPTION) e.description = "El texto es muy largo. Resúmelo un poco.";
  if (r.vehicle.brand.trim().length < 2) e.brand = "Escribe la marca del auto.";
  if (r.vehicle.model.trim().length < 1) e.model = "Escribe el modelo del auto.";
  if (r.vehicle.plate && !isValidPlate(r.vehicle.plate)) e.plate = "Revisa la patente o déjala en blanco.";
  if (r.customer.name.trim().length < 2) e.name = "Escribe tu nombre.";
  if (!isValidPhone(r.customer.phone)) e.phone = "Escribe un teléfono válido.";
  if (r.photos.length > MAX_QUOTE_PHOTOS) e.photos = "Máximo 4 fotos.";
  return e;
}
