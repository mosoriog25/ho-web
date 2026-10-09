import "server-only";
import { isUuid, photoPathOk } from "./quote-photos";
import { cleanManualQuote, type CleanManualQuote, type ManualQuoteInput } from "@/lib/manual-quote";
import { MAX_QUOTE_PHOTOS, type FieldErrors } from "@/lib/validation";

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
// Los números pueden llegar como número o texto: se normalizan a texto y se validan igual que el formulario.
const text = (v: unknown, max: number): string | null => {
  if (v === undefined || v === null) return "";
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return typeof v === "string" && v.length <= max ? v : null;
};

export type ParsedManualQuote = { quoteId: string | null; paths: string[]; quote: CleanManualQuote };

const FIELDS: [keyof ManualQuoteInput, number][] = [
  ["serviceId", 60], ["name", 200], ["phone", 40], ["email", 300], ["plate", 30], ["brand", 100], ["model", 100], ["year", 10],
  ["description", 3000], ["source", 20], ["assignedTo", 40], ["note", 4000], ["amount", 30],
];

export function parseManualQuoteBody(raw: unknown, opts: { create: boolean }): { ok: true; value: ParsedManualQuote } | { ok: false; fields: FieldErrors } {
  const bad: FieldErrors = { form: "Revisa los datos e inténtalo de nuevo." };
  if (!isObj(raw)) return { ok: false, fields: bad };
  const input: Partial<Record<keyof ManualQuoteInput, string>> = {};
  for (const [k, max] of FIELDS) {
    const v = text(raw[k], max);
    if (v === null) return { ok: false, fields: bad };
    input[k] = v;
  }
  const cleaned = cleanManualQuote({ ...(input as ManualQuoteInput), source: (input.source || "otro") as ManualQuoteInput["source"], serviceId: input.serviceId || "otro" });
  if (!cleaned.ok) return cleaned;
  if (cleaned.value.assignedTo && !isUuid(cleaned.value.assignedTo)) return { ok: false, fields: { assignedTo: "Elige a la persona responsable." } };

  let quoteId: string | null = null;
  let paths: string[] = [];
  if (opts.create) {
    if (!isUuid(raw.quoteId)) return { ok: false, fields: bad };
    quoteId = raw.quoteId;
    const p = raw.paths === undefined || raw.paths === null ? [] : raw.paths;
    if (!Array.isArray(p) || p.length > MAX_QUOTE_PHOTOS) return { ok: false, fields: { photos: "Máximo 4 fotos." } };
    if (!p.every((x) => photoPathOk(quoteId as string, x)) || new Set(p).size !== p.length) return { ok: false, fields: { photos: "Las fotos no son válidas." } };
    paths = p as string[];
    if (cleaned.value.source === "web") return { ok: false, fields: { source: "Elige de dónde llegó la consulta." } };
  }
  return { ok: true, value: { quoteId, paths, quote: cleaned.value } };
}

/** Parámetros comunes de las funciones SQL admin_create_quote / admin_update_quote. */
export const quoteRpcArgs = (q: CleanManualQuote) => ({
  p_service_id: q.serviceId,
  p_name: q.name,
  p_phone: q.phone,
  p_email: q.email,
  p_plate: q.plate,
  p_brand: q.brand,
  p_model: q.model,
  p_year: q.year,
  p_description: q.description,
  p_source: q.source,
  p_assigned_to: q.assignedTo,
  p_note: q.note,
  p_amount: q.amount,
});
