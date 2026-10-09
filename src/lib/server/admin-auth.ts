import "server-only";
import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/auth/staff";
import { fail, liveOnly, sameOrigin } from "./api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Puerta de las rutas /api/admin: modo live, mismo origen y sesión de PERSONAL (public.staff, validada contra Auth).
 * Devuelve también el cliente con la sesión de la persona, para que RLS siga decidiendo en la base.
 */
export async function requireStaff(request: Request, opts: { write?: boolean } = {}) {
  const off = liveOnly();
  if (off) return { res: off } as const;
  if (opts.write !== false && !sameOrigin(request)) return { res: fail(403, "invalid", "Solicitud no permitida.") } as const;
  const access = await getAdminAccess();
  if (access.status === "anon") return { res: noStore(401, "Tu sesión venció. Entra de nuevo con tu PIN.") } as const;
  if (access.status === "error") return { res: noStore(503, "El servicio no está disponible por ahora.") } as const;
  if (access.status !== "staff") return { res: noStore(403, "No tienes permiso.") } as const;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { res: noStore(503, "El servicio no está disponible por ahora.") } as const;
  return { staff: access, supabase } as const;
}

const noStore = (status: number, message: string) =>
  NextResponse.json({ error: { code: status === 503 ? "unavailable" : "invalid", message } }, { status, headers: { "Cache-Control": "no-store" } });
