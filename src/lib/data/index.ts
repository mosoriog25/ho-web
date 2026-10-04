import { hoMode } from "@/config/booking";
import { demoApi } from "./demo-api";
import type { HoPublicApi } from "./types";

/**
 * Único punto de entrada a los datos públicos.
 *  demo -> localStorage (solo pruebas)
 *  live -> (pendiente) cliente HTTP hacia rutas /api respaldadas por Supabase
 *  off  -> null: la agenda está apagada
 */
export function getPublicApi(): HoPublicApi | null {
  if (hoMode === "demo") return demoApi;
  return null;
}

export * from "./types";
