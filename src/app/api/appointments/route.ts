import { after } from "next/server";
import { dispatchPush } from "@/lib/server/push";
import { generateAppointmentCode } from "@/lib/server/codes";
import { parseAppointmentBody } from "@/lib/server/appointments";
import { fail, liveOnly, logError, ok, readJson, sameOrigin } from "@/lib/server/api";
import { loadLiveAvailability } from "@/lib/server/availability";
import { enforceRateLimit, LIMITS } from "@/lib/server/rate-limit";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

// Solicitud de hora (nace "pendiente"; H&O la confirma). Todo se valida aquí: el navegador no es de fiar.
const SLOT_TAKEN = "Esa hora ya no está disponible. Elige otra, por favor.";

export async function POST(request: Request) {
  const off = liveOnly();
  if (off) return off;
  if (!sameOrigin(request)) return fail(403, "invalid", "Solicitud no permitida.");

  const db = createSupabaseServiceClient();
  if (!db) return fail(503, "unavailable", "El servicio no está disponible por ahora.");

  // Límite de frecuencia por IP: antes de leer el cuerpo, para que un abuso cueste lo mínimo.
  const limited = await enforceRateLimit(request, db, "appointments", LIMITS.appointments);
  if (limited) return limited;

  const body = await readJson(request);
  if (!body.ok) return body.res;

  const parsed = parseAppointmentBody(body.data);
  if (!parsed.ok) return fail(400, "invalid", "Revisa los datos e inténtalo de nuevo.", parsed.fields);
  const { request: req, honeypot, db: d } = parsed.value;

  // Honeypot: un bot llenó el campo oculto. Se responde "éxito" sin guardar nada para no darle pistas.
  if (honeypot) return ok({ code: generateAppointmentCode() });

  try {
    // 1) La hora debe seguir libre según reglas, bloqueos, reservas, anticipación mínima y horizonte.
    const { availability } = await loadLiveAvailability(db);
    if (!availability[req.date]?.includes(req.time)) return fail(409, "slot_taken", SLOT_TAKEN);

    // 2) Se guarda en UNA transacción (función create_appointment_request). Si dos personas envían a la vez,
    //    la base de datos deja pasar a una sola (índice único) y revierte a la otra por completo.
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateAppointmentCode();
      const { error } = await db.rpc("create_appointment_request", {
        p_code: code,
        p_service_id: req.serviceId,
        p_name: req.customer.name,
        p_phone: d.phone,
        p_email: d.email,
        p_plate: d.plate,
        p_brand: req.vehicle.brand,
        p_model: req.vehicle.model,
        p_year: d.year,
        p_slot_date: req.date,
        p_slot_time: req.time,
        p_comment: d.comment,
      });
      if (!error) {
        after(() => dispatchPush(db).then(() => undefined)); // aviso a H&O; su fallo no afecta la solicitud (el evento queda en la base)
        return ok({ code });
      }

      const msg = error.message ?? "";
      if (error.code === "23505" && msg.includes("appointments_one_active_per_slot")) return fail(409, "slot_taken", SLOT_TAKEN);
      if (error.code === "23505" && msg.includes("appointments_code_key")) continue; // código repetido: se prueba otro
      if (error.code === "P0001" && msg.includes("Hora bloqueada")) return fail(409, "slot_taken", SLOT_TAKEN);
      if (error.code === "P0001" && msg.includes("too_many_active")) {
        return fail(429, "too_many", "Ya tienes varias solicitudes pendientes. Espera a que H&O las confirme o escríbenos.");
      }
      logError("api/appointments rpc", error);
      return fail(503, "unavailable", "No pudimos enviar tu solicitud. Inténtalo otra vez o llámanos.");
    }
    return fail(503, "unavailable", "No pudimos enviar tu solicitud. Inténtalo otra vez o llámanos.");
  } catch (e) {
    logError("api/appointments", e);
    return fail(503, "unavailable", "No pudimos enviar tu solicitud. Inténtalo otra vez o llámanos.");
  }
}
