import { fail, logError, ok, readJson } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/admin-auth";
import { isUuid } from "@/lib/server/quote-photos";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

// Quita UN dispositivo de la persona (por su endpoint o por su id). Nunca toca dispositivos de otras personas.
export async function POST(request: Request) {
  const gate = await requireStaff(request);
  if ("res" in gate) return gate.res;
  const svc = createSupabaseServiceClient();
  if (!svc) return fail(503, "unavailable", "El servicio no está disponible por ahora.");

  const body = await readJson(request);
  if (!body.ok) return body.res;
  const { endpoint, id } = (body.data ?? {}) as { endpoint?: unknown; id?: unknown };
  let q = svc.from("push_subscriptions").delete().eq("user_id", gate.staff.userId);
  if (typeof endpoint === "string" && endpoint.length <= 1000) q = q.eq("endpoint", endpoint);
  else if (isUuid(id)) q = q.eq("id", id);
  else return fail(400, "invalid", "Dispositivo no válido.");
  const { error } = await q;
  if (error) {
    logError("api/admin/push/unsubscribe", error);
    return fail(503, "unavailable", "No pudimos desactivar los avisos. Inténtalo otra vez.");
  }
  return ok({ ok: true });
}
