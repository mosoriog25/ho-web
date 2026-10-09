import { after } from "next/server";
import { generateQuoteCode } from "@/lib/server/codes";
import { fail, logError, ok, readJson } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/admin-auth";
import { parseManualQuoteBody, quoteRpcArgs } from "@/lib/server/admin-quotes";
import { dispatchPush } from "@/lib/server/push";
import { findBadPhotos, findStalePhotos } from "@/lib/server/quote-photos";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

// Registro manual de una cotización (WhatsApp, teléfono, presencial). Solo personal con sesión; además la función SQL
// admin_create_quote corre con la sesión de la persona (RLS) y vuelve a exigir is_staff(). Es idempotente por `quoteId`:
// un doble toque o un reintento devuelven la misma cotización. No se envía ningún mensaje al cliente.
const GENERIC = "No pudimos guardar la cotización. Revisa tu conexión e inténtalo otra vez.";

export async function POST(request: Request) {
  const gate = await requireStaff(request);
  if ("res" in gate) return gate.res;

  const body = await readJson(request, 32 * 1024);
  if (!body.ok) return body.res;
  const parsed = parseManualQuoteBody(body.data, { create: true });
  if (!parsed.ok) return fail(400, "invalid", "Revisa los datos marcados.", parsed.fields);
  const { quoteId, paths, quote } = parsed.value;
  const id = quoteId as string;

  const svc = createSupabaseServiceClient();
  try {
    if (paths.length > 0) {
      if (!svc) return fail(503, "unavailable", GENERIC);
      const bad = await findBadPhotos(svc, paths);
      if (bad.length > 0) return fail(400, "invalid", "Alguna foto no se pudo validar. Súbela de nuevo o guarda sin fotos.", { photos: "Alguna foto no es válida." });
      const stale = await findStalePhotos(svc, id, paths);
      if (stale && stale.length > 0) return fail(400, "invalid", "Las fotos llevan demasiado tiempo subidas. Vuelve a agregarlas.", { photos: "Vuelve a agregar las fotos." });
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateQuoteCode();
      const { data, error } = await gate.supabase.rpc("admin_create_quote", { p_quote_id: id, p_code: code, ...quoteRpcArgs(quote), p_paths: paths });
      if (!error) {
        const row = (Array.isArray(data) ? data[0] : data) as { quote_id: string; quote_code: string; was_created: boolean } | null;
        if (!row) return fail(503, "unavailable", GENERIC);
        // El aviso se envía DESPUÉS de responder y su fallo nunca afecta lo guardado (el evento ya está en la bandeja de la base).
        if (row.was_created && svc) after(() => dispatchPush(svc).then(() => undefined));
        return ok({ id: row.quote_id, code: row.quote_code, created: row.was_created });
      }
      const msg = error.message ?? "";
      if (error.code === "23505" && msg.includes("quotes_code_key")) continue; // código repetido: se prueba otro
      if (error.code === "42501" || msg.includes("forbidden")) return fail(403, "invalid", "No tienes permiso para registrar cotizaciones.");
      if (error.code === "23505") return fail(409, "invalid", "Esas fotos ya se usaron en otra cotización. Súbelas de nuevo.");
      if (error.code === "23503") return fail(400, "invalid", "La persona responsable no es válida.", { assignedTo: "Elige a la persona responsable." });
      if (error.code === "P0001") return fail(400, "invalid", "Revisa los datos e inténtalo de nuevo.");
      logError("api/admin/quotes rpc", error);
      return fail(503, "unavailable", GENERIC);
    }
    return fail(503, "unavailable", GENERIC);
  } catch (e) {
    logError("api/admin/quotes", e);
    return fail(503, "unavailable", GENERIC);
  }
}
