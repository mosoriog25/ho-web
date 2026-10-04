import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { hoMode } from "@/config/booking";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Respaldo del código de 6 dígitos: el enlace del correo llega aquí.
//  ?token_hash=...&type=email  -> funciona aunque se abra en otro navegador o dispositivo
//  ?code=...                   -> flujo PKCE (solo en el mismo navegador que pidió el acceso)
// Solo se redirige a /admin (nunca a una dirección enviada por el visitante).
export async function GET(request: NextRequest) {
  if (hoMode !== "live") return new NextResponse(null, { status: 404 });
  const { searchParams, origin } = new URL(request.url);
  const supabase = await createSupabaseServerClient();
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const code = searchParams.get("code");

  let ok = false;
  if (supabase && tokenHash && type === "email") {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType })).error;
  } else if (supabase && code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  }
  return NextResponse.redirect(`${origin}/admin${ok ? "" : "?acceso=enlace"}`, { status: 303 });
}
