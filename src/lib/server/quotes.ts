import "server-only";
import { serviceById } from "@/config/services";
import type { QuoteRequest } from "@/lib/data/types";
import { customerKey } from "@/lib/phone";
import { MAX_QUOTE_PHOTOS, normalizePlate, validateQuoteRequest, type FieldErrors } from "@/lib/validation";
import { isUuid, photoPathOk } from "./quote-photos";

// Validación del cuerpo de POST /api/quotes. Nada de lo que llega del navegador es confiable.

const str = (v: unknown, max: number): string | null => (typeof v === "string" && v.length <= max ? v : null);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export type ParsedQuote = {
  request: QuoteRequest;
  quoteId: string | null; // el que entregó /api/quotes/uploads (null si no hay fotos)
  paths: string[];
  honeypot: string;
  db: { phone: string; plate: string };
};

export function parseQuoteBody(raw: unknown): { ok: true; value: ParsedQuote } | { ok: false; fields: FieldErrors } {
  const bad: FieldErrors = { form: "Revisa los datos e inténtalo de nuevo." };
  if (!isObj(raw) || !isObj(raw.vehicle) || !isObj(raw.customer)) return { ok: false, fields: bad };
  const { vehicle: v, customer: c } = raw;

  const serviceId = str(raw.serviceId, 60);
  const description = str(raw.description, 1500);
  const brand = str(v.brand, 60);
  const model = str(v.model, 60);
  const plateRaw = v.plate === undefined || v.plate === null ? "" : str(v.plate, 20);
  const name = str(c.name, 120);
  const phoneRaw = str(c.phone, 30);
  const honeypot = raw.website === undefined || raw.website === null ? "" : str(raw.website, 200) ?? "x";
  if ([serviceId, description, brand, model, plateRaw, name, phoneRaw].some((x) => x === null)) return { ok: false, fields: bad };

  // Fotos: hasta 4 rutas del bucket, todas dentro de la carpeta de ESTA cotización.
  const pathsRaw = raw.paths === undefined || raw.paths === null ? [] : raw.paths;
  if (!Array.isArray(pathsRaw) || pathsRaw.length > MAX_QUOTE_PHOTOS) return { ok: false, fields: { photos: "Máximo 4 fotos." } };
  const quoteId = raw.quoteId === undefined || raw.quoteId === null ? null : raw.quoteId;
  if (quoteId !== null && !isUuid(quoteId)) return { ok: false, fields: bad };
  if (pathsRaw.length > 0 && (quoteId === null || !pathsRaw.every((p) => photoPathOk(quoteId, p)) || new Set(pathsRaw).size !== pathsRaw.length)) {
    return { ok: false, fields: { photos: "Las fotos no son válidas." } };
  }
  const paths = pathsRaw as string[];

  const plate = plateRaw ? normalizePlate(plateRaw) : "";
  const request: QuoteRequest = {
    serviceId: serviceId as QuoteRequest["serviceId"],
    customer: { name: name!.trim(), phone: phoneRaw!.trim() },
    vehicle: { brand: brand!.trim(), model: model!.trim(), plate: plate || undefined },
    description: description!.trim(),
    photos: paths, // solo para reutilizar la validación compartida (cuenta de fotos)
  };
  if (!serviceById(request.serviceId)) return { ok: false, fields: { serviceId: "Elige qué quieres cotizar." } };

  const fields = validateQuoteRequest(request);
  const phone = customerKey(request.customer.phone);
  if (!/^[0-9]{8,15}$/.test(phone)) fields.phone = "Escribe un teléfono válido.";
  if (Object.keys(fields).length) return { ok: false, fields };

  return { ok: true, value: { request, quoteId: quoteId as string | null, paths, honeypot, db: { phone, plate } } };
}
