// G5.1: límites por IP, Retry-After, concurrencia real, privacidad de la tabla. Escribe SOLO contadores (con IP hasheada) y los
// elimina al terminar. Usa IPs de documentación en la cabecera x-nf-client-connection-ip.
import { createHmac } from "node:crypto";
import { baseUrl, check, envOrThrow, fakeIp, http, isLive, section, serviceClient, skip } from "../lib.mts";

const count = (a: number[], v: number) => a.filter((x) => x === v).length;
const codes = (rs: Response[]) => rs.map((r) => r.status);

export async function run() {
  // Solo local: en Netlify la plataforma SOBRESCRIBE x-nf-client-connection-ip con la IP real, así que las "IPs distintas" de esta suite
  // compartirían un solo contador (fallos falsos) y gastarían los topes diarios reales de quien la ejecuta. Contra un branch deploy se
  // usa `netlify-ip`, que sí prueba la IP real impuesta por la plataforma.
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(baseUrl).hostname))
    return skip("N/A en Netlify (SKIP, no es PASS): la plataforma reescribe la cabecera de IP; el comportamiento completo se valida en local y en Netlify con `netlify-ip`");
  if (!(await isLive())) return skip("el servidor no está en modo live");
  const salt = envOrThrow("RATE_LIMIT_SALT");
  const svc = serviceClient();
  const hashOf = (ip: string) => createHmac("sha256", salt).update(ip).digest("hex").slice(0, 32);
  const used = new Set<string>();
  const ip = (n: number) => { const v = fakeIp(n); used.add(v); return v; };
  try {
    section("Reservas: 5 por 10 min, Retry-After y aislamiento entre IPs");
    const A = ip(2); const seq: Response[] = [];
    for (let i = 0; i < 7; i++) seq.push(await http("/api/appointments", { method: "POST", ip: A }));
    const st = codes(seq);
    check("las 5 primeras llegan a la validación (400); la 6ª y la 7ª son 429", st.slice(0, 5).every((s) => s === 400) && st[5] === 429 && st[6] === 429, st.join(","));
    const ra = Number(seq[5].headers.get("retry-after")); const body = await seq[5].json();
    check("Retry-After entero entre 1 y 600 s", Number.isInteger(ra) && ra >= 1 && ra <= 600, `${ra}s`);
    check("el 429 es claro, en español y sin caché", body.error?.code === "too_many" && /Demasiados intentos/.test(body.error.message) && seq[5].headers.get("cache-control") === "no-store");
    check("otra IP no se ve afectada", (await http("/api/appointments", { method: "POST", ip: ip(3) })).status === 400);
    check("x-forwarded-for no sirve para evadir el límite", (await http("/api/appointments", { method: "POST", ip: A, headers: { "x-forwarded-for": "198.51.100.77" } })).status === 429);

    section("Topes diarios (contador sembrado justo debajo del tope)");
    const D = ip(4); for (let i = 0; i < 14; i++) await svc.rpc("rate_limit_hit", { p_key: `appointments:1d:${hashOf(D)}`, p_limit: 15, p_window_seconds: 86400 });
    const d1 = await http("/api/appointments", { method: "POST", ip: D }), d2 = await http("/api/appointments", { method: "POST", ip: D });
    const dra = Number(d2.headers.get("retry-after"));
    check("reservas: la 15 del día pasa y la 16 es 429 con Retry-After de horas", d1.status === 400 && d2.status === 429 && dra > 600 && dra <= 86400, `${dra}s`);
    const U2 = ip(6); for (let i = 0; i < 19; i++) await svc.rpc("rate_limit_hit", { p_key: `quote-uploads:1d:${hashOf(U2)}`, p_limit: 20, p_window_seconds: 86400 });
    const u1 = await http("/api/quotes/uploads", { method: "POST", ip: U2, body: { count: 0 } }), u2 = await http("/api/quotes/uploads", { method: "POST", ip: U2, body: { count: 0 } });
    check("subidas: la 20 del día pasa y la 21 es 429", u1.status === 400 && u2.status === 429);

    section("Subidas (8 por 10 min) y cotizaciones (5 por 10 min)");
    const U = ip(5), us: number[] = []; for (let i = 0; i < 10; i++) us.push((await http("/api/quotes/uploads", { method: "POST", ip: U, body: { count: 0 } })).status);
    check("subidas: 8 pasan y desde la 9ª son 429", us.slice(0, 8).every((s) => s === 400) && us[8] === 429 && us[9] === 429, us.join(","));
    const Q = ip(7), qs: number[] = []; for (let i = 0; i < 7; i++) qs.push((await http("/api/quotes", { method: "POST", ip: Q })).status);
    check("cotizaciones: 5 pasan y la 6ª y 7ª son 429", qs.slice(0, 5).every((s) => s === 400) && qs[5] === 429 && qs[6] === 429, qs.join(","));

    section("Concurrencia REAL: ráfagas en paralelo (pasan exactamente los permitidos)");
    const pc = codes(await Promise.all(Array.from({ length: 20 }, () => http("/api/quotes", { method: "POST", ip: ip(8) }))));
    check("20 cotizaciones a la vez: 5 pasan y 15 son 429", count(pc, 400) === 5 && count(pc, 429) === 15, `${count(pc, 400)}/${count(pc, 429)}`);
    const pa = codes(await Promise.all(Array.from({ length: 12 }, () => http("/api/appointments", { method: "POST", ip: ip(9) }))));
    check("12 reservas a la vez: 5 pasan y 7 son 429", count(pa, 400) === 5 && count(pa, 429) === 7, `${count(pa, 400)}/${count(pa, 429)}`);
    const pu = codes(await Promise.all(Array.from({ length: 15 }, () => http("/api/quotes/uploads", { method: "POST", ip: ip(10), body: { count: 0 } }))));
    check("15 solicitudes de subida a la vez: 8 pasan y 7 son 429", count(pu, 400) === 8 && count(pu, 429) === 7, `${count(pu, 400)}/${count(pu, 429)}`);
    const pv = codes(await Promise.all(Array.from({ length: 70 }, () => http("/api/availability", { ip: ip(11) }))));
    check("70 consultas de disponibilidad a la vez: 60 pasan y 10 son 429", count(pv, 200) === 60 && count(pv, 429) === 10, `${count(pv, 200)}/${count(pv, 429)}`);

    section("Sin IP confiable el limitador se omite; privacidad de la tabla");
    const noip = codes(await Promise.all(Array.from({ length: 8 }, () => http("/api/quotes", { method: "POST" }))));
    check("sin cabecera de IP: ninguna petición se bloquea (se registra el motivo)", count(noip, 429) === 0);
    const rows = (await svc.from("rate_limits").select("key").limit(5000)).data ?? [];
    check("ninguna clave contiene una IP en claro", !rows.some((r) => /203\.0\.113/.test(r.key)));
    check("todas las claves tienen la forma <ruta>:<ventana>:<hash de 32 hex>", rows.every((r) => /^[a-z0-9-]+:(1m|10m|1d):[0-9a-f]{32}$/.test(r.key) || !/^(availability|appointments|quote-uploads|quotes):/.test(r.key)));
    check("el hash de una IP de prueba se reproduce con la sal real, y no con otra", rows.some((r) => r.key === `appointments:10m:${hashOf(A)}`) && !rows.some((r) => r.key === `appointments:10m:${createHmac("sha256", "otra-sal").update(A).digest("hex").slice(0, 32)}`));
  } finally {
    // Limpieza: solo los contadores de las IPs de prueba de esta corrida
    for (const v of used) await svc.from("rate_limits").delete().like("key", `%:${hashOf(v)}`);
  }
}
