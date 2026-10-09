import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authCookieOptions, supabasePublicEnv } from "./env";

/**
 * Refresca la sesión de Supabase en cada visita a /admin y /auth (los Server Components no pueden
 * escribir cookies). NO autoriza nada: la autorización real ocurre en el servidor (lib/auth/staff.ts) y en RLS.
 */
export async function refreshSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const hardenHeaders = (r: NextResponse) => {
    r.headers.set("Cache-Control", "private, no-store");
    r.headers.set("X-Robots-Tag", "noindex, nofollow");
    return r;
  };
  const env = supabasePublicEnv();
  if (!env) return hardenHeaders(response);

  const supabase = createServerClient(env.url, env.anonKey, {
    cookieOptions: authCookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await supabase.auth.getClaims();
  return hardenHeaders(response);
}
