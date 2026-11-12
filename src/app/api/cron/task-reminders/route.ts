import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { liveOnly, logError } from "@/lib/server/api";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

// Vercel Cron llama esta ruta con Authorization: Bearer CRON_SECRET.
// Idempotente: la función SQL generate_task_reminders() inserta con clave única (persona, tarea, momento): llamarla dos veces, o dos
// instancias a la vez, nunca duplica un aviso. Solo devuelve una cantidad (nunca datos de tareas ni de personas).
const sha = (v: string) => createHash("sha256").update(v).digest();
const safeEqual = (a: string, b: string) => timingSafeEqual(sha(a), sha(b));
const NO_STORE = { "Cache-Control": "no-store" };

async function runTaskReminders(request: Request) {
  const off = liveOnly();
  if (off) return off;

  const expected = process.env.CRON_SECRET;
  if (!expected) {
    logError("api/cron/task-reminders", { message: "CRON_SECRET no está configurado" });
    return NextResponse.json({ error: "No configurado." }, { status: 503, headers: NO_STORE });
  }
  const header = request.headers.get("authorization");
  if (!header) return NextResponse.json({ error: "Falta autorización." }, { status: 401, headers: { "WWW-Authenticate": "Bearer", ...NO_STORE } });
  const given = /^Bearer (.+)$/.exec(header)?.[1];
  if (!given || !safeEqual(given, expected)) return NextResponse.json({ error: "Prohibido." }, { status: 403, headers: NO_STORE });

  const db = createSupabaseServiceClient();
  if (!db) return NextResponse.json({ error: "Servicio no disponible." }, { status: 503, headers: NO_STORE });

  const { data, error } = await db.rpc("generate_task_reminders");
  if (error || typeof data !== "number" || !Number.isSafeInteger(data) || data < 0) {
    const migrationPending = error?.code === "PGRST202" || error?.code === "42883";
    logError("api/cron/task-reminders", { message: error?.code || "Respuesta inválida del RPC" });
    return NextResponse.json(
      { ok: false, error: migrationPending ? "migration_pending" : "rpc_failed" },
      { status: migrationPending ? 503 : 502, headers: NO_STORE },
    );
  }
  return NextResponse.json({ ok: true, created: data }, { headers: NO_STORE });
}

export const GET = runTaskReminders;
export const POST = runTaskReminders;
