import { after } from "next/server";
import { dispatchPush } from "@/lib/server/push";
import { generateQuoteCode } from "@/lib/server/codes";
import { fail, liveOnly, logError, ok, readJson, sameOrigin } from "@/lib/server/api";
import { findBadPhotos, findStalePhotos, removePhotos } from "@/lib/server/quote-photos";
import { parseQuoteBody } from "@/lib/server/quotes";
import { enforceRateLimit, LIMITS } from "@/lib/server/rate-limit";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

// Paso 2 de "cotizar": recibe los datos y las rutas de las fotos YA subidas. La cotización solo existe si TODO es válido:
// cada archivo está en el bucket y es un JPEG real, y la base guarda cliente + cotización + fotos en una transacción.
const GENERIC = "No pudimos enviar tu cotización. Inténtalo otra vez o llámanos.";

export async function POST(request: Request) {
  const off = liveOnly();
  if (off) return off;
  if (!sameOrigin(request)) return fail(403, "invalid", "Solicitud no permitida.");

  const db = createSupabaseServiceClient();
  if (!db) return fail(503, "unavailable", "El servicio no está disponible por ahora.");

  const limited = await enforceRateLimit(request, db, "quotes", LIMITS.quotes);
  if (limited) return limited;

  const body = await readJson(request);
  if (!body.ok) return body.res;

  const parsed = parseQuoteBody(body.data);
  if (!parsed.ok) return fail(400, "invalid", "Revisa los datos e inténtalo de nuevo.", parsed.fields);
  const { request: req, quoteId: sentId, paths, honeypot, db: d } = parsed.value;

  // Honeypot: se responde "éxito" sin guardar. Las subidas quedan huérfanas y la limpieza las borra.
  if (honeypot) return ok({ code: generateQuoteCode() });

  // Cualquier salida sin cotización borra las fotos ya subidas (no quedan archivos sueltos).
  const reject = async (status: number, code: "invalid" | "too_many" | "unavailable", message: string) => {
    await removePhotos(db, paths).catch((e) => logError("api/quotes remove", e));
    return fail(status, code, message);
  };

  try {
    const quoteId0 = sentId ?? "";
    if (paths.length > 0) {
      const bad = await findBadPhotos(db, paths);
      if (bad.length > 0) return reject(400, "invalid", "Alguna foto no se pudo validar. Prueba con otras fotos o envía sin fotos.");
      // Fotos subidas hace más de 23 h ya están cerca de la limpieza de huérfanos (24 h): se piden de nuevo.
      const stale = await findStalePhotos(db, quoteId0, paths);
      if (stale && stale.length > 0) return reject(400, "invalid", "Las fotos llevan demasiado tiempo subidas. Vuelve a agregarlas.");
    }

    const quoteId = sentId ?? crypto.randomUUID();
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateQuoteCode();
      const { error } = await db.rpc("create_quote_request", {
        p_quote_id: quoteId,
        p_code: code,
        p_service_id: req.serviceId,
        p_name: req.customer.name,
        p_phone: d.phone,
        p_plate: d.plate,
        p_brand: req.vehicle.brand,
        p_model: req.vehicle.model,
        p_description: req.description,
        p_paths: paths,
      });
      if (!error) {
        // Aviso a H&O DESPUÉS de responder. Su fallo no afecta la cotización: el evento ya quedó en la bandeja de la base y se reintenta.
        after(() => dispatchPush(db).then(() => undefined));
        return ok({ code });
      }

      const msg = error.message ?? "";
      if (error.code === "23505" && msg.includes("quotes_code_key")) continue; // código repetido: se prueba otro
      if (error.code === "23505") return reject(400, "invalid", "Esa solicitud ya fue enviada o sus fotos ya se usaron."); // mismo id o misma foto
      if (error.code === "P0001" && msg.includes("too_many_active")) {
        return reject(429, "too_many", "Ya tienes varias cotizaciones abiertas. Espera a que H&O las revise o escríbenos.");
      }
      if (error.code === "P0001" && (msg.includes("too_many_photos") || msg.includes("Máximo 4") || msg.includes("invalid_photo_path"))) {
        return reject(400, "invalid", "Las fotos no son válidas.");
      }
      logError("api/quotes rpc", error);
      return reject(503, "unavailable", GENERIC);
    }
    return reject(503, "unavailable", GENERIC);
  } catch (e) {
    logError("api/quotes", e);
    return reject(503, "unavailable", GENERIC);
  }
}
