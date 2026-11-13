import { requireStaff } from "@/lib/server/admin-auth";
import { fail, readJson } from "@/lib/server/api";
import { BUDGET_SERVICES, budgetTotal, parseDirectBudget, type SavedBudget } from "@/lib/budget";
import { makeBudgetPdf } from "@/lib/server/budget-pdf";

export const runtime = "nodejs";

/**
 * Presupuesto PDF independiente (botón del inicio). Usa el MISMO motor que el flujo de cotizaciones (makeBudgetPdf),
 * pero NO lee ni escribe en Supabase: arma el documento en memoria y lo devuelve. Misma puerta de acceso (solo personal).
 */
export async function POST(request: Request) {
  const gate = await requireStaff(request);
  if ("res" in gate) return gate.res;
  const body = await readJson(request, 16000);
  if (!body.ok) return body.res;
  const b = parseDirectBudget(body.data);
  if (!b) return fail(400, "invalid", "Revisa cliente, conceptos, cantidades y precios.");
  const saved: SavedBudget = {
    id: crypto.randomUUID(),
    service_name: BUDGET_SERVICES.find((s) => s.id === b.serviceId)!.name,
    items: b.items,
    total: budgetTotal(b.items),
    created_at: new Date().toISOString(),
    created_by_name: gate.staff.displayName,
    customer_name: b.customerName,
    vehicle: b.vehicle,
    quote_code: b.reference,
  };
  const pdf = await makeBudgetPdf(saved);
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="Presupuesto-HO-${saved.id.slice(0, 8)}.pdf"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
