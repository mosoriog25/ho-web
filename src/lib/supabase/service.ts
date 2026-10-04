import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente con la SERVICE ROLE: se salta RLS. SOLO servidor (rutas /api). Nunca importar desde un componente de cliente
 * (el import "server-only" hace fallar el build si pasa). La clave jamás lleva prefijo NEXT_PUBLIC_.
 */
export function createSupabaseServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export type ServiceClient = NonNullable<ReturnType<typeof createSupabaseServiceClient>>;
