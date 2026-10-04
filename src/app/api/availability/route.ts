import { NextResponse } from "next/server";
import { fail, liveOnly, logError } from "@/lib/server/api";
import { loadLiveAvailability } from "@/lib/server/availability";
import { enforceRateLimit, LIMITS } from "@/lib/server/rate-limit";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

// Horas libres para /agendar. Solo fechas y horas: ningún dato de clientes.
// Caché corta en la CDN (15 s): reduce la espera y protege la base; no cambia nada importante porque la reserva
// vuelve a validar la hora al enviarse. Las respuestas servidas desde la caché no gastan el cupo de IP.
const CACHE = "public, max-age=0, s-maxage=15, stale-while-revalidate=30";

export async function GET(request: Request) {
  const off = liveOnly();
  if (off) return off;
  const db = createSupabaseServiceClient();
  if (!db) return fail(503, "unavailable", "El servicio no está disponible por ahora.");

  const limited = await enforceRateLimit(request, db, "availability", LIMITS.availability);
  if (limited) return limited;

  try {
    const { availability, testRules } = await loadLiveAvailability(db);
    return NextResponse.json({ availability, testRules }, { headers: { "Cache-Control": CACHE } });
  } catch (e) {
    logError("api/availability", e);
    return fail(503, "unavailable", "No pudimos cargar las horas. Inténtalo otra vez.");
  }
}
