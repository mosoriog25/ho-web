import { NextResponse } from "next/server";
import { fail, liveOnly, logError, readJson } from "@/lib/server/api";
import { authenticatePin } from "@/lib/server/pin-login";
import { tooManyRequests } from "@/lib/server/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

// Entrada a H&O Admin con PIN. Verifica el PIN en el servidor y abre una sesión REAL de Supabase Auth para esa persona:
// la service role solo se usa para pedir un token de un solo uso (no se envía ningún correo) que el mismo servidor canjea con
// verifyOtp; la sesión resultante pasa por RLS y por la tabla staff como cualquier otra. Nunca se fabrica un JWT.
const GENERIC = "PIN incorrecto. Revísalo e inténtalo de nuevo.";
const UNAVAILABLE = "No pudimos validar el PIN ahora. Inténtalo en unos minutos.";
const noStore = { "Cache-Control": "no-store" };

/** Solo el propio sitio: exige Origin (los navegadores lo envían en todo POST) y rechaza Sec-Fetch-Site de otro sitio. */
function fromOwnSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  try {
    return new URL(origin).host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host"));
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const off = liveOnly();
  if (off) return off;
  if (!fromOwnSite(request)) return fail(403, "invalid", "Solicitud no permitida.");

  const db = createSupabaseServiceClient();
  const supabase = await createSupabaseServerClient();
  if (!db || !supabase) return fail(503, "unavailable", UNAVAILABLE);

  const body = await readJson(request);
  if (!body.ok) return body.res;
  const pin = body.data && typeof body.data === "object" ? (body.data as { pin?: unknown }).pin : undefined;

  const auth = await authenticatePin(request, db, pin);
  if (!auth.ok) {
    if (auth.status === 429) return tooManyRequests(auth.retryAfter ?? 60);
    if (auth.status === 503) return fail(503, "unavailable", UNAVAILABLE);
    return fail(auth.status === 400 ? 400 : 401, "invalid", GENERIC);
  }

  // Token de un solo uso para esa persona (sin correo). El mismo servidor lo canjea y deja las cookies de sesión.
  const { data: link, error: linkError } = await db.auth.admin.generateLink({ type: "magiclink", email: auth.email });
  const tokenHash = link?.properties?.hashed_token;
  if (linkError || !tokenHash) {
    logError("admin/login generateLink", linkError ?? { message: "sin token" });
    return fail(503, "unavailable", UNAVAILABLE);
  }
  const { error: verifyError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
  if (verifyError) {
    logError("admin/login verifyOtp", verifyError);
    return fail(503, "unavailable", UNAVAILABLE);
  }
  return NextResponse.json({ ok: true }, { status: 200, headers: noStore });
}
