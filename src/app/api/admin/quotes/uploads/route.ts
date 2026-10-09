import { fail, logError, ok, readJson } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/admin-auth";
import { isUuid, QUOTE_BUCKET } from "@/lib/server/quote-photos";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { MAX_QUOTE_PHOTOS } from "@/lib/validation";

// URLs firmadas de subida para las fotos de una cotización registrada a mano (solo personal). Mismo bucket privado que la web.
// El id de la cotización lo elige el formulario (y es el que hace idempotente el guardado); las rutas quedan dentro de quotes/<id>/.
export async function POST(request: Request) {
  const gate = await requireStaff(request);
  if ("res" in gate) return gate.res;
  const svc = createSupabaseServiceClient();
  if (!svc) return fail(503, "unavailable", "El servicio no está disponible por ahora.");

  const body = await readJson(request);
  if (!body.ok) return body.res;
  const { quoteId, count } = (body.data ?? {}) as { quoteId?: unknown; count?: unknown };
  if (!isUuid(quoteId) || typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > MAX_QUOTE_PHOTOS) {
    return fail(400, "invalid", `Puedes subir entre 1 y ${MAX_QUOTE_PHOTOS} fotos.`);
  }
  try {
    const uploads: { path: string; signedUrl: string }[] = [];
    for (let i = 0; i < count; i++) {
      const path = `quotes/${quoteId}/${crypto.randomUUID()}.jpg`;
      const { data, error } = await svc.storage.from(QUOTE_BUCKET).createSignedUploadUrl(path);
      if (error || !data) throw error ?? new Error("sin URL firmada");
      uploads.push({ path, signedUrl: data.signedUrl });
    }
    return ok({ uploads });
  } catch (e) {
    logError("api/admin/quotes/uploads", e);
    return fail(503, "unavailable", "No pudimos preparar la subida de fotos. Inténtalo otra vez.");
  }
}
