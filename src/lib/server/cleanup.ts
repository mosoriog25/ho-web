import "server-only";
import type { ServiceClient } from "@/lib/supabase/service";
import { cleanupOrphanUploads, ORPHAN_MIN_AGE_MS, type OrphanCleanupResult } from "./quote-photos";

// Mantenimiento diario (lo llama /api/cron/cleanup). Dos tareas INDEPENDIENTES: que una falle no impide la otra.
//  1) Borra subidas de fotos huérfanas (sin cotización) de más de 24 h. Nunca toca fotos de cotizaciones guardadas.
//  2) Purga contadores de límite de frecuencia que ya vencieron (más de 2 días; las ventanas más largas duran 1 día).
// NO borra cotizaciones, clientes, reservas ni fotos vinculadas: no existe ninguna política de retención aprobada.

export type CleanupResult = {
  ok: boolean;
  orphans: (Partial<OrphanCleanupResult> & { error?: string }) | null;
  rateLimitsPurged: number | null;
  rateLimitsError?: string;
};

export async function runCleanup(db: ServiceClient, opts: { now?: () => number; orphanMinAgeMs?: number; root?: string } = {}): Promise<CleanupResult> {
  const result: CleanupResult = { ok: true, orphans: null, rateLimitsPurged: null };

  try {
    result.orphans = await cleanupOrphanUploads(db, opts.orphanMinAgeMs ?? ORPHAN_MIN_AGE_MS, opts.now, opts.root);
    if (result.orphans.errors?.length) result.ok = false;
  } catch (e) {
    result.orphans = { error: e instanceof Error ? e.message : "error inesperado" }; // abortó ANTES de borrar nada
    result.ok = false;
  }

  try {
    const { data, error } = await db.rpc("rate_limit_purge");
    if (error) throw error;
    result.rateLimitsPurged = typeof data === "number" ? data : 0;
  } catch (e) {
    result.rateLimitsError = e instanceof Error ? e.message : (e as { message?: string })?.message ?? "error inesperado";
    result.ok = false;
  }
  return result;
}
