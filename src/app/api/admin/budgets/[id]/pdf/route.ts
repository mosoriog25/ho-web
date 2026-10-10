import { requireStaff } from "@/lib/server/admin-auth";
import { fail } from "@/lib/server/api";
import { makeBudgetPdf } from "@/lib/server/budget-pdf";
import type { SavedBudget } from "@/lib/budget";
export const runtime="nodejs";
export async function GET(request:Request,ctx:{params:Promise<{id:string}>}){
  const gate=await requireStaff(request,{write:false});if("res" in gate)return gate.res;
  const {id}=await ctx.params;const {data,error}=await gate.supabase.from("quote_budgets").select("*").eq("id",id).single();
  if(error||!data)return fail(404,"invalid","No encontramos el presupuesto.");
  const pdf=await makeBudgetPdf(data as SavedBudget);
  return new Response(new Uint8Array(pdf),{headers:{"Content-Type":"application/pdf","Content-Disposition":`inline; filename="Presupuesto-${data.quote_code}-${id.slice(0,8)}.pdf"`,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
