import { requireStaff } from "@/lib/server/admin-auth";
import { fail, ok, readJson } from "@/lib/server/api";
import { BUDGET_SERVICES, budgetTotal, parseBudget } from "@/lib/budget";

type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, ctx: Context) {
  const gate = await requireStaff(request, { write: false }); if ("res" in gate) return gate.res;
  const { id } = await ctx.params;
  const { data, error } = await gate.supabase.from("quote_budgets").select("*").eq("quote_id",id).order("created_at",{ascending:false});
  if(error) return fail(503,"unavailable","No pudimos cargar los presupuestos.");return ok({ budgets:data });
}
export async function POST(request: Request, ctx: Context) {
  const gate = await requireStaff(request); if ("res" in gate) return gate.res;
  const { id } = await ctx.params;
  const body=await readJson(request,16000);if(!body.ok)return body.res;
  const b=parseBudget(body.data);if(!b)return fail(400,"invalid","Revisa conceptos, cantidades y precios.");
  const {data:q,error:qe}=await gate.supabase.from("quotes").select("code,vehicle_brand,vehicle_model,vehicle_plate,customers(name)").eq("id",id).single();
  if(qe||!q)return fail(404,"invalid","No encontramos esta cotización.");
  const customer=q.customers as unknown as { name:string };
  const row={id:b.id,quote_id:id,service_name:BUDGET_SERVICES.find(s=>s.id===b.serviceId)!.name,items:b.items,total:budgetTotal(b.items),created_by:gate.staff.userId,created_by_name:gate.staff.displayName,customer_name:customer.name,vehicle:[q.vehicle_brand,q.vehicle_model,q.vehicle_plate].filter(Boolean).join(" "),quote_code:q.code};
  const {error}=await gate.supabase.from("quote_budgets").insert(row);
  if(error && error.code!=="23505")return fail(503,"unavailable","No pudimos guardar. Inténtalo de nuevo.");
  if(error){const {data:existing}=await gate.supabase.from("quote_budgets").select("id").eq("id",b.id).eq("quote_id",id).eq("created_by",gate.staff.userId).maybeSingle();if(!existing)return fail(409,"invalid","La referencia ya existe.");}
  return ok({id:b.id});
}
