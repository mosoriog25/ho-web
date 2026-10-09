import { createBrowserClient } from "@supabase/ssr";
import { authCookieOptions, supabasePublicEnv } from "./env";

/** Cliente del navegador (clave anon + sesión del usuario). La sesión vive en cookies, no en localStorage. */
export function createSupabaseBrowserClient() {
  const env = supabasePublicEnv();
  if (!env) throw new Error("Falta configurar Supabase (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY).");
  return createBrowserClient(env.url, env.anonKey, { cookieOptions: authCookieOptions });
}
