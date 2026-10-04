import { fail, liveOnly, logError, ok, readJson, sameOrigin } from "@/lib/server/api";
import { cleanupOrphanUploads, QUOTE_BUCKET } from "@/lib/server/quote-photos";
import { enforceRateLimit, LIMITS } from "@/lib/server/rate-limit";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { MAX_QUOTE_PHOTOS } from "@/lib/validation";

// Paso 1 de "cotizar con fotos": entrega una URL FIRMADA de subida por foto (una sola ruta fija, vence en 2 horas).
// No crea ninguna cotización: si el cliente no termina, solo quedan archivos huérfanos que la limpieza elimina.
export async function POST(request: Request) {
  const off = liveOnly();
  if (off) return off;
  if (!sameOrigin(request)) return fail(403, "invalid", "Solicitud no permitida.");

  const db = createSupabaseServiceClient();
  if (!db) return fail(503, "unavailable", "El servicio no está disponible por ahora.");

  const limited = await enforceRateLimit(request, db, "quote-uploads", LIMITS.quoteUploads);
  if (limited) return limited;

  const body = await readJson(request);
  if (!body.ok) return body.res;
  const count = (body.data as { count?: unknown } | null)?.count;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > MAX_QUOTE_PHOTOS) {
    return fail(400, "invalid", `Puedes subir entre 1 y ${MAX_QUOTE_PHOTOS} fotos.`);
  }

  try {
    const quoteId = crypto.randomUUID();
    const uploads: { path: string; signedUrl: string }[] = [];
    for (let i = 0; i < count; i++) {
      const path = `quotes/${quoteId}/${crypto.randomUUID()}.jpg`;
      const { data, error } = await db.storage.from(QUOTE_BUCKET).createSignedUploadUrl(path);
      if (error || !data) throw error ?? new Error("sin URL firmada");
      uploads.push({ path, signedUrl: data.signedUrl });
    }
    // Mantenimiento oportunista (1 de cada 5 solicitudes): borra subidas huérfanas de más de 24 horas.
    if (Math.random() < 0.2) await cleanupOrphanUploads(db, 24 * 60 * 60 * 1000).catch((e) => logError("api/quotes/uploads cleanup", e));
    return ok({ quoteId, uploads });
  } catch (e) {
    logError("api/quotes/uploads", e);
    return fail(503, "unavailable", "No pudimos preparar la subida de fotos. Inténtalo otra vez.");
  }
}
