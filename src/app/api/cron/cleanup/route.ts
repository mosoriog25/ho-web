import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { liveOnly, logError } from "@/lib/server/api";
import { runCleanup } from "@/lib/server/cleanup";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

// Mantenimiento diario. SOLO lo llama la función programada de Netlify (netlify/functions/cleanup.mts) o una persona con el
// secreto. Protegido con CRON_SECRET: 401 sin cabecera Authorization, 403 con secreto incorrecto. Solo POST (no hay GET: una
// visita o un prefetch jamás debe disparar un borrado).
const sha = (v: string) => createHash("sha256").update(v).digest();
const safeEqual = (a: string, b: string) => timingSafeEqual(sha(a), sha(b)); // tiempo constante, sin importar el largo

export async function POST(request: Request) {
  const off = liveOnly();
  if (off) return off;

  const expected = process.env.CRON_SECRET;
  if (!expected) {
    logError("api/cron/cleanup", { message: "CRON_SECRET no está configurado" });
    return NextResponse.json({ error: "No configurado." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  const header = request.headers.get("authorization");
  if (!header) return NextResponse.json({ error: "Falta autorización." }, { status: 401, headers: { "WWW-Authenticate": "Bearer", "Cache-Control": "no-store" } });
  const given = /^Bearer (.+)$/.exec(header)?.[1];
  if (!given || !safeEqual(given, expected)) return NextResponse.json({ error: "Prohibido." }, { status: 403, headers: { "Cache-Control": "no-store" } });

  const db = createSupabaseServiceClient();
  if (!db) return NextResponse.json({ error: "Servicio no disponible." }, { status: 503, headers: { "Cache-Control": "no-store" } });

  const result = await runCleanup(db);
  if (!result.ok) logError("api/cron/cleanup", { message: JSON.stringify({ orphans: result.orphans?.error ?? result.orphans?.errors, rateLimits: result.rateLimitsError }).slice(0, 300) });
  // Solo cantidades y mensajes técnicos: nunca ids de cotizaciones ni datos personales.
  return NextResponse.json(result, { status: result.ok ? 200 : 500, headers: { "Cache-Control": "no-store" } });
}
