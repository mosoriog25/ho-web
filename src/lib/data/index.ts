import { hoMode } from "@/config/booking";
import { demoApi } from "./demo-api";
import { liveApi } from "./live-api";
import type { HoPublicApi } from "./types";

/**
 * Único punto de entrada a los datos públicos.
 *  demo -> localStorage (solo pruebas)
 *  live -> cliente HTTP hacia las rutas /api, respaldadas por Supabase (la service role vive solo en el servidor)
 *  off  -> null: la agenda está apagada
 */
export function getPublicApi(): HoPublicApi | null {
  if (hoMode === "demo") return demoApi;
  if (hoMode === "live") return liveApi;
  return null;
}

export * from "./types";
