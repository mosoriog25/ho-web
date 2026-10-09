import { after } from "next/server";
import { fail, logError, ok, readJson } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/admin-auth";
import { dispatchPush } from "@/lib/server/push";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

// Registra (o renueva) el dispositivo de la persona. Si el mismo dispositivo estaba asociado a otra cuenta, pasa a esta: un
// dispositivo recibe avisos de UNA sola cuenta. Se guarda con la service role porque el navegador no puede escribir esta tabla.
const FAIL = "No pudimos activar los avisos. Inténtalo otra vez.";

export async function POST(request: Request) {
  const gate = await requireStaff(request);
  if ("res" in gate) return gate.res;
  const svc = createSupabaseServiceClient();
  if (!svc) return fail(503, "unavailable", FAIL);

  const body = await readJson(request);
  if (!body.ok) return body.res;
  const d = (body.data ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const { endpoint } = d;
  const p256dh = d.keys?.p256dh;
  const auth = d.keys?.auth;
  if (typeof endpoint !== "string" || !/^https:\/\//.test(endpoint) || endpoint.length > 1000 || typeof p256dh !== "string" || !p256dh || p256dh.length > 200 || typeof auth !== "string" || !auth || auth.length > 100) {
    return fail(400, "invalid", "Dispositivo no válido.");
  }
  const ua = (request.headers.get("user-agent") ?? "").slice(0, 300);

  // created_at solo se fija al crear: un dispositivo que se renueva conserva su antigüedad. Si cambia de cuenta, se reinicia.
  const { data: prev } = await svc.from("push_subscriptions").select("id, user_id").eq("endpoint", endpoint).maybeSingle();
  const row = { user_id: gate.staff.userId, endpoint, p256dh, auth, user_agent: ua, last_seen_at: new Date().toISOString() };
  const res = prev && prev.user_id !== gate.staff.userId
    ? await svc.from("push_subscriptions").delete().eq("id", prev.id).then(() => svc.from("push_subscriptions").insert(row))
    : await svc.from("push_subscriptions").upsert(row, { onConflict: "endpoint" });
  if (res.error) {
    logError("api/admin/push/subscribe", res.error);
    return fail(503, "unavailable", FAIL);
  }
  after(() => dispatchPush(svc).then(() => undefined)); // aprovecha la visita para reintentar eventos pendientes
  return ok({ ok: true });
}
