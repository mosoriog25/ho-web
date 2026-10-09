import { fail, logError, ok, readJson } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/admin-auth";
import { parseManualQuoteBody, quoteRpcArgs } from "@/lib/server/admin-quotes";
import { isUuid } from "@/lib/server/quote-photos";

// Completar o corregir una cotización (web o manual). Misma doble barrera que al crear: sesión de personal + RLS/is_staff() en la base.
const GENERIC = "No pudimos guardar los cambios. Revisa tu conexión e inténtalo otra vez.";

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const gate = await requireStaff(request);
  if ("res" in gate) return gate.res;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail(400, "invalid", "Cotización no válida.");

  const body = await readJson(request, 32 * 1024);
  if (!body.ok) return body.res;
  const parsed = parseManualQuoteBody(body.data, { create: false });
  if (!parsed.ok) return fail(400, "invalid", "Revisa los datos marcados.", parsed.fields);

  const { error } = await gate.supabase.rpc("admin_update_quote", { p_quote_id: id, ...quoteRpcArgs(parsed.value.quote) });
  if (!error) return ok({ ok: true });
  if (error.code === "42501" || (error.message ?? "").includes("forbidden")) return fail(403, "invalid", "No tienes permiso para editar cotizaciones.");
  if (error.code === "P0002") return fail(404, "invalid", "No encontramos esta cotización.");
  if (error.code === "23503") return fail(400, "invalid", "La persona responsable no es válida.", { assignedTo: "Elige a la persona responsable." });
  if (error.code === "P0001") return fail(400, "invalid", "Revisa los datos e inténtalo de nuevo.");
  logError("api/admin/quotes PATCH", error);
  return fail(503, "unavailable", GENERIC);
}
