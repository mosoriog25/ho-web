import { fail, ok } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/admin-auth";
import { pushConfigured, sendTestPush } from "@/lib/server/push";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

// "Probar avisos": manda un aviso de prueba a los dispositivos de ESTA persona (sin datos de clientes).
const lastByUser = new Map<string, number>();

export async function POST(request: Request) {
  const gate = await requireStaff(request);
  if ("res" in gate) return gate.res;
  const svc = createSupabaseServiceClient();
  if (!svc || !pushConfigured()) return fail(503, "unavailable", "Los avisos todavía no están configurados.");
  const last = lastByUser.get(gate.staff.userId) ?? 0;
  if (Date.now() - last < 10_000) return fail(429, "too_many", "Espera unos segundos antes de probar otra vez.");
  lastByUser.set(gate.staff.userId, Date.now());
  const r = await sendTestPush(svc, gate.staff.userId);
  return ok(r);
}
