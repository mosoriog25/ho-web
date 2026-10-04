// Utilidades compartidas de las pruebas de QA (scripts/qa). Ver README.md para el modelo de seguridad.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const args = process.argv.slice(2);
export const flags = new Set(args.filter((a) => a.startsWith("--")));
export const suiteNames = args.filter((a) => !a.startsWith("--"));

export const baseUrl = (process.env.QA_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Variables de entorno (de .env.local). Nunca se imprimen sus valores. */
export function envOrThrow(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Falta la variable ${name} (usa .env.local; ver scripts/qa/README.md)`);
  return v;
}
export const supabaseUrl = () => envOrThrow("NEXT_PUBLIC_SUPABASE_URL");
export const anonKey = () => envOrThrow("NEXT_PUBLIC_SUPABASE_ANON_KEY");
export const serviceKey = () => envOrThrow("SUPABASE_SERVICE_ROLE_KEY");
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
export const serviceClient = (): SupabaseClient => createClient(supabaseUrl(), serviceKey(), opts);
export const anonClient = (): SupabaseClient => createClient(supabaseUrl(), anonKey(), opts);

// ---------------------------------------------------------------- resultados
export const stats = { checks: 0, fails: 0 };
export function check(label: string, cond: boolean, extra = "") {
  stats.checks++;
  if (!cond) stats.fails++;
  console.log(`${cond ? "OK  " : "FAIL"} ${label}${extra ? "  · " + extra : ""}`);
}
export const section = (t: string) => console.log(`\n── ${t}`);
export const skip = (why: string) => console.log(`SKIP ${why}`);

// ---------------------------------------------------------------- datos de prueba
export const uuid = () => crypto.randomUUID();
/** JPEG mínimo válido para las pruebas (inicio FF D8 FF, fin FF D9). */
export function jpeg(n = 800): Uint8Array {
  const b = new Uint8Array(n);
  b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; b[3] = 0xe0; b[n - 2] = 0xff; b[n - 1] = 0xd9;
  return b;
}
/** IP de documentación (203.0.113.x) distinta por corrida, para no mezclar contadores entre corridas. */
const run = Math.floor(Math.random() * 200) + 20;
export const fakeIp = (n: number) => `203.0.113.${((run + n) % 250) + 1}`;

export async function http(path: string, o: { method?: string; ip?: string | null; body?: unknown; headers?: Record<string, string> } = {}): Promise<Response> {
  const method = o.method ?? "GET";
  return fetch(baseUrl + path, {
    method,
    headers: { ...(method === "POST" ? { "Content-Type": "application/json" } : {}), ...(o.ip ? { "x-nf-client-connection-ip": o.ip } : {}), ...o.headers },
    ...(method === "POST" ? { body: JSON.stringify(o.body ?? {}) } : {}),
    cache: "no-store",
  });
}

/** ¿El servidor bajo prueba está en modo live? (en off/demo las rutas /api responden 404). */
export async function isLive(): Promise<boolean> {
  try {
    return (await http("/api/availability")).status !== 404;
  } catch {
    return false;
  }
}

/** Destinos permitidos para pruebas que ESCRIBEN: localhost y branch deploys de Netlify (nunca el sitio de producción). */
export function targetAllowsWrites(): { ok: boolean; why: string } {
  const host = new URL(baseUrl).hostname;
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return { ok: true, why: "localhost" };
  if (/^[a-z0-9-]+--[a-z0-9-]+\.netlify\.app$/.test(host)) return { ok: true, why: "branch deploy de Netlify" };
  if (flags.has("--allow-remote-target")) return { ok: true, why: "autorizado con --allow-remote-target" };
  return { ok: false, why: `"${host}" no es localhost ni un branch deploy; usa --allow-remote-target solo si estás SEGURO de que no es producción` };
}
