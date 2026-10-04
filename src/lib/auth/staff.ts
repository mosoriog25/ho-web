import { cache } from "react";
import { hoMode } from "@/config/booking";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Acceso a H&O Admin (solo servidor). Auth dice QUIÉN eres; la tabla public.staff dice si ENTRAS.
 *  anon   : sin sesión válida -> pantalla de acceso
 *  denied : sesión válida pero no está en staff -> acceso denegado
 *  staff  : puede usar el Admin
 *  error  : falta configuración o Supabase no responde (no se concede acceso)
 */
export type AdminAccess =
  | { status: "anon" }
  | { status: "denied"; email: string }
  | { status: "staff"; userId: string; email: string; displayName: string }
  | { status: "error"; reason: "config" | "unavailable" };

export const getAdminAccess = cache(async (): Promise<AdminAccess> => {
  if (hoMode !== "live") return { status: "error", reason: "config" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { status: "error", reason: "config" };

  // getUser() valida el token contra el servidor de Auth (no basta con leer la cookie).
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    // Sin sesión (o sesión vencida) es lo normal; un fallo de red no debe mostrarse como "sin sesión".
    const missing = !error || error.name === "AuthSessionMissingError" || error.status === 401 || error.status === 403;
    return missing ? { status: "anon" } : { status: "error", reason: "unavailable" };
  }

  const email = data.user.email ?? "";
  // RLS: la política staff_self solo deja ver la fila propia; si no existe, no es personal.
  const { data: row, error: staffError } = await supabase.from("staff").select("display_name").eq("user_id", data.user.id).maybeSingle();
  if (staffError) return { status: "error", reason: "unavailable" };
  if (!row) return { status: "denied", email };
  return { status: "staff", userId: data.user.id, email, displayName: row.display_name };
});
