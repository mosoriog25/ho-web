import "server-only";
import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import type { ServiceClient } from "@/lib/supabase/service";
import { logError } from "./api";

// Límite de frecuencia por IP de las rutas públicas. La IP se hashea AQUÍ con una sal secreta (RATE_LIMIT_SALT) antes de
// enviarse a la base: nunca se almacena ni se registra una IP en claro. El conteo es atómico (función SQL rate_limit_hit).

export type Rule = { name: string; limit: number; windowSeconds: number };

const MIN = 60;
const DAY = 24 * 60 * 60;

/** Límites aprobados por el Founder (G5). Se comprueba primero la ventana corta, así un bloqueo corto no gasta el cupo diario. */
export const LIMITS = {
  availability: [{ name: "1m", limit: 60, windowSeconds: MIN }],
  appointments: [
    { name: "10m", limit: 5, windowSeconds: 10 * MIN },
    { name: "1d", limit: 15, windowSeconds: DAY },
  ],
  quoteUploads: [
    { name: "10m", limit: 8, windowSeconds: 10 * MIN },
    { name: "1d", limit: 20, windowSeconds: DAY },
  ],
  quotes: [{ name: "10m", limit: 5, windowSeconds: 10 * MIN }],
} satisfies Record<string, Rule[]>;

/**
 * IP del cliente. En Netlify la cabecera x-nf-client-connection-ip la fija la plataforma. Respaldo: x-real-ip.
 * No se usa x-forwarded-for porque el primer valor lo puede escribir el visitante. Sin IP confiable devuelve null.
 */
export function clientIp(request: Request): string | null {
  const ip = (request.headers.get("x-nf-client-connection-ip") ?? request.headers.get("x-real-ip") ?? "").trim();
  return ip && ip.length <= 64 ? ip : null;
}

export const hashIp = (ip: string, salt: string) => createHmac("sha256", salt).update(ip).digest("hex").slice(0, 32);

function waitText(seconds: number): string {
  if (seconds <= 90) return "unos segundos";
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 120) return `${minutes} minutos`;
  return `${Math.ceil(minutes / 60)} horas`;
}

export function tooManyRequests(retryAfter: number): NextResponse {
  return NextResponse.json(
    { error: { code: "too_many", message: `Demasiados intentos seguidos. Espera ${waitText(retryAfter)} e inténtalo de nuevo.` } },
    { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } },
  );
}

/**
 * Aplica las reglas de una ruta. Devuelve la respuesta 429 (con Retry-After) si se superó alguna, o null si puede seguir.
 * Si no se puede limitar (sin IP confiable, sin sal, o la base falla) la petición PASA y se registra el motivo: un fallo
 * del limitador no debe dejar sin servicio a los clientes (la base también respalda con sus propias restricciones).
 */
export async function enforceRateLimit(request: Request, db: ServiceClient, scope: string, rules: Rule[]): Promise<NextResponse | null> {
  const ip = clientIp(request);
  const salt = process.env.RATE_LIMIT_SALT;
  // DIAGNÓSTICO TEMPORAL (G5.3, quitar tras resolver): solo banderas, nunca la IP, la sal ni hashes.
  console.log(
    "[rl-diag]",
    JSON.stringify({
      scope,
      hasRateLimitSalt: Boolean(salt),
      saltLength: salt?.length ?? 0,
      hasNfIp: request.headers.has("x-nf-client-connection-ip"),
      hasRealIp: request.headers.has("x-real-ip"),
      ipSource: request.headers.get("x-nf-client-connection-ip") ? "x-nf-client-connection-ip" : request.headers.get("x-real-ip") ? "x-real-ip" : "none",
      willCallRpc: Boolean(ip && salt),
    }),
  );
  if (!ip || !salt) {
    logError("rate-limit omitido", { code: !ip ? "sin_ip" : "sin_sal", message: `${scope}: ${!ip ? "sin cabecera de IP confiable" : "falta RATE_LIMIT_SALT"}` });
    return null;
  }
  const who = hashIp(ip, salt);
  for (const rule of rules) {
    const { data, error } = await db.rpc("rate_limit_hit", { p_key: `${scope}:${rule.name}:${who}`, p_limit: rule.limit, p_window_seconds: rule.windowSeconds });
    if (error) {
      logError("rate-limit", error);
      return null;
    }
    const row = (data as { allowed: boolean; retry_after: number }[] | null)?.[0];
    if (row && !row.allowed) return tooManyRequests(row.retry_after);
  }
  return null;
}
