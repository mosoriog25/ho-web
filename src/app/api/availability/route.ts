import { fail, liveOnly, logError, ok } from "@/lib/server/api";
import { loadLiveAvailability } from "@/lib/server/availability";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

// Horas libres para /agendar. Solo fechas y horas: ningún dato de clientes.
export async function GET() {
  const off = liveOnly();
  if (off) return off;
  const db = createSupabaseServiceClient();
  if (!db) return fail(503, "unavailable", "El servicio no está disponible por ahora.");
  try {
    const { availability, testRules } = await loadLiveAvailability(db);
    return ok({ availability, testRules });
  } catch (e) {
    logError("api/availability", e);
    return fail(503, "unavailable", "No pudimos cargar las horas. Inténtalo otra vez.");
  }
}
