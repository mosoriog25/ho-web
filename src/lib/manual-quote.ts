import { serviceById } from "@/config/services";
import { customerKey } from "./phone";
import { isValidEmail, isValidPhone, isValidPlate, normalizePlate, type FieldErrors } from "./validation";

// Cotización registrada a mano (WhatsApp, teléfono, presencial). Solo nombre y teléfono son obligatorios:
// una consulta real casi siempre llega con información incompleta, y se puede completar después.

export const MANUAL_SOURCES = [
  { id: "whatsapp", label: "WhatsApp" },
  { id: "telefono", label: "Teléfono" },
  { id: "presencial", label: "Presencial" },
  { id: "otro", label: "Otro" },
] as const;
export type ManualSource = (typeof MANUAL_SOURCES)[number]["id"];
export type QuoteSource = ManualSource | "web";
export const sourceLabel = (s: QuoteSource): string => (s === "web" ? "Web" : MANUAL_SOURCES.find((x) => x.id === s)?.label ?? "Otro");

export const OTHER_SERVICE = "otro";
export const serviceTitle = (id: string) => (id === OTHER_SERVICE ? "Otro / por definir" : serviceById(id)?.title ?? "Servicio");

export type ManualQuoteInput = {
  serviceId: string;
  name: string;
  phone: string;
  email: string;
  plate: string;
  brand: string;
  model: string;
  year: string; // texto del formulario
  description: string;
  source: ManualSource | "web";
  assignedTo: string; // id de staff, "" = sin responsable
  note: string;
  amount: string; // pesos chilenos, texto del formulario
};

export type CleanManualQuote = {
  serviceId: string;
  name: string;
  phone: string; // dígitos normalizados
  email: string | null;
  plate: string | null;
  brand: string | null;
  model: string | null;
  year: number | null;
  description: string;
  source: QuoteSource;
  assignedTo: string | null;
  note: string | null;
  amount: number | null;
};

export const MAX_AMOUNT = 999_999_999;

/** "$ 120.000" -> 120000. Vacío -> null. Algo que no es un entero de pesos -> NaN. */
export function parseAmount(s: string): number | null {
  const t = s.replace(/[\s$.]/g, "").replace(/clp/i, "");
  if (!t) return null;
  return /^\d{1,9}$/.test(t) ? Number(t) : NaN;
}

export function cleanManualQuote(i: ManualQuoteInput, thisYear = new Date().getFullYear()): { ok: true; value: CleanManualQuote } | { ok: false; fields: FieldErrors } {
  const e: FieldErrors = {};
  const name = i.name.trim().replace(/\s+/g, " ");
  const phone = customerKey(i.phone);
  const email = i.email.trim();
  const plate = i.plate.trim() ? normalizePlate(i.plate) : "";
  const brand = i.brand.trim();
  const model = i.model.trim();
  const yearText = i.year.trim();
  const year = yearText ? Number(yearText) : null;
  const amount = parseAmount(i.amount);
  const description = i.description.trim();
  const note = i.note.trim();

  if (name.length < 2) e.name = "Escribe el nombre del cliente (al menos 2 letras).";
  else if (name.length > 120) e.name = "El nombre es muy largo.";
  if (!i.phone.trim()) e.phone = "Escribe el teléfono del cliente.";
  else if (!isValidPhone(i.phone) || !/^[0-9]{8,15}$/.test(phone)) e.phone = "Revisa el teléfono. Ejemplo: 9 1234 5678.";
  if (email && (!isValidEmail(email) || email.length > 254)) e.email = "Revisa el correo o déjalo en blanco.";
  if (plate && !isValidPlate(plate)) e.plate = "Revisa la patente (ejemplo BBCD12) o déjala en blanco.";
  if (brand && (brand.length < 2 || brand.length > 60)) e.brand = "La marca debe tener entre 2 y 60 letras.";
  if (model.length > 60) e.model = "El modelo es muy largo.";
  if (year !== null && (!Number.isInteger(year) || year < 1950 || year > thisYear + 1)) e.year = "Revisa el año del auto.";
  if (i.serviceId !== OTHER_SERVICE && !serviceById(i.serviceId)) e.serviceId = "Elige el servicio o deja «Otro / por definir».";
  if (description.length > 1500) e.description = "El texto es muy largo (máximo 1.500 letras).";
  if (i.source !== "web" && !MANUAL_SOURCES.some((s) => s.id === i.source)) e.source = "Elige de dónde llegó la consulta.";
  if (i.assignedTo.length > 64) e.assignedTo = "Elige a la persona responsable.";
  if (note.length > 2000) e.note = "La nota es muy larga (máximo 2.000 letras).";
  if (amount !== null && (Number.isNaN(amount) || amount > MAX_AMOUNT)) e.amount = "Escribe el monto en pesos, solo números. Ejemplo: 120000.";
  if (Object.keys(e).length) return { ok: false, fields: e };

  return {
    ok: true,
    value: {
      serviceId: i.serviceId,
      name,
      phone,
      email: email || null,
      plate: plate || null,
      brand: brand || null,
      model: model || null,
      year,
      description,
      source: i.source,
      assignedTo: i.assignedTo || null,
      note: note || null,
      amount,
    },
  };
}

export const formatClp = (n: number) => `$${n.toLocaleString("es-CL")}`;
