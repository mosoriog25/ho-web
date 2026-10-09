import "server-only";
import type { ServiceClient } from "@/lib/supabase/service";
import { logError } from "./api";
import { DUMMY_HASH, PIN_RE, verifyPin } from "./pin-hash";
import { clientIp, hashIp, type Rule } from "./rate-limit";

// Acceso a H&O Admin con PIN. El PIN solo se verifica aquí (servidor). Cada intento se cuenta ANTES de comprobarlo, en la base
// (rate_limit_hit es atómica), así que ráfagas simultáneas no pueden superar el tope. El limitador FALLA CERRADO: si no se puede
// contar, no se prueba ningún PIN.

const MIN = 60;
export const LOGIN_LIMITS = {
  perIp: [
    { name: "10m", limit: 6, windowSeconds: 10 * MIN },
    { name: "1d", limit: 30, windowSeconds: 24 * 60 * MIN },
  ] satisfies Rule[],
  /** Tope global (todas las IP). Con 10^8 PIN posibles, 60 intentos por hora vuelven inviable adivinarlo aunque se repartan las IP. */
  global: { name: "1h", limit: 60, windowSeconds: 60 * MIN } satisfies Rule,
};

export type PinResult =
  | { ok: true; userId: string; email: string }
  | { ok: false; status: 400 | 401 | 429 | 503; retryAfter?: number };

type HitRow = { allowed: boolean; retry_after: number };

async function hit(db: ServiceClient, key: string, rule: Rule): Promise<{ allowed: boolean; retryAfter: number } | null> {
  const { data, error } = await db.rpc("rate_limit_hit", { p_key: key, p_limit: rule.limit, p_window_seconds: rule.windowSeconds });
  const row = (data as HitRow[] | null)?.[0];
  if (error || !row) {
    logError("pin-login rate-limit", error ?? { message: "respuesta vacía" });
    return null;
  }
  return { allowed: row.allowed, retryAfter: row.retry_after };
}

/** Cuenta el intento. Devuelve null si puede continuar, o el resultado de rechazo. */
async function countAttempt(request: Request, db: ServiceClient): Promise<PinResult | null> {
  const ip = clientIp(request);
  const salt = process.env.RATE_LIMIT_SALT;
  if (!ip || !salt) {
    logError("pin-login", { message: !ip ? "sin cabecera de IP confiable" : "falta RATE_LIMIT_SALT" });
    return { ok: false, status: 503 };
  }
  const who = hashIp(ip, salt);
  const checks: [string, Rule][] = [
    ...LOGIN_LIMITS.perIp.map((r): [string, Rule] => [`pin-login:${r.name}:${who}`, r]),
    [`pin-login:${LOGIN_LIMITS.global.name}:all`, LOGIN_LIMITS.global],
  ];
  for (const [key, rule] of checks) {
    const r = await hit(db, key, rule);
    if (!r) return { ok: false, status: 503 };
    if (!r.allowed) return { ok: false, status: 429, retryAfter: r.retryAfter };
  }
  return null;
}

type PinRow = { user_id: string; pin_hash: string; staff: { email: string } | { email: string }[] | null };

/**
 * Valida el PIN y devuelve la identidad de la persona. Respuesta idéntica (401) para PIN incorrecto, revocado o sin permiso.
 * Siempre hace el trabajo de hash completo (contra todos los PIN activos, o uno falso) para no delatar nada por el tiempo.
 */
export async function authenticatePin(request: Request, db: ServiceClient, pin: unknown): Promise<PinResult> {
  const limited = await countAttempt(request, db);
  if (limited) return limited;
  if (typeof pin !== "string" || !PIN_RE.test(pin)) return { ok: false, status: 400 };

  const { data, error } = await db.from("staff_pins").select("user_id, pin_hash, staff!inner(email)").is("revoked_at", null);
  if (error) {
    logError("pin-login staff_pins", error);
    return { ok: false, status: 503 };
  }
  const rows = (data ?? []) as unknown as PinRow[];
  const candidates = rows.length ? rows : [{ user_id: "", pin_hash: DUMMY_HASH, staff: null } satisfies PinRow];
  const matches = await Promise.all(candidates.map(async (row) => ((await verifyPin(pin, row.pin_hash)) ? row : null)));
  const hits = matches.filter((r): r is PinRow => r !== null && r.user_id !== "");
  if (hits.length !== 1) return { ok: false, status: 401 }; // 0 = incorrecto; >1 = PIN repetido entre personas (nunca se concede)
  const staff = Array.isArray(hits[0].staff) ? hits[0].staff[0] : hits[0].staff;
  if (!staff?.email) return { ok: false, status: 401 };
  return { ok: true, userId: hits[0].user_id, email: staff.email };
}
