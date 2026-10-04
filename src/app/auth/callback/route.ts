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
  // Supabase emite el enlace del correo como "email" (OTP) o "magiclink" según la plantilla; ambos son un acceso por correo.
  if (supabase && tokenHash && (type === "email" || type === "magiclink")) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType });
    ok = !error;
    if (error) console.error("[auth/callback] verifyOtp", error.status ?? "", error.code ?? "", error.message); // sin tokens
  } else if (supabase && code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
    if (error) console.error("[auth/callback] exchangeCode", error.status ?? "", error.code ?? "", error.message);
  }
  return NextResponse.redirect(`${origin}/admin${ok ? "" : "?acceso=enlace"}`, { status: 303 });
}
