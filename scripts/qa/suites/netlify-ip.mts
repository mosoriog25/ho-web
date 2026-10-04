// G5.3: ¿la IP con la que se limita es la REAL (la fija la plataforma) o el visitante puede falsificarla?
// Escribe solo contadores de límite de frecuencia (IP hasheada), que expiran solos. Pensada para un branch deploy de Netlify.
//
// Cómo funciona: se gasta el cupo de POST /api/quotes (5 por 10 min) enviando la cabecera x-nf-client-connection-ip = IP "A".
// Luego se envía una petición con una IP "B" distinta.
//  - Netlify (la plataforma REESCRIBE la cabecera con la IP real): B comparte el mismo cupo que A -> B es 429. CORRECTO.
//  - Si B pasa (400), la cabecera es falsificable: un atacante podría saltarse el límite cambiándola. HAY QUE ARREGLARLO.
//  - En localhost no hay plataforma que reescriba la cabecera (B pasa): se omite.
import { baseUrl, check, fakeIp, http, isLive, section, skip } from "../lib.mts";

export async function run() {
  const host = new URL(baseUrl).hostname;
  if (host === "localhost" || host === "127.0.0.1") return skip("en localhost la cabecera no la reescribe ninguna plataforma; ejecútala contra un branch deploy");
  if (!(await isLive())) return skip("el servidor no está en modo live");
  const A = fakeIp(90), B = fakeIp(91);
  const seen: string[] = [];
  try {
    section("Cabecera de IP en Netlify");
    for (let i = 0; i < 7; i++) seen.push(String((await http("/api/quotes", { method: "POST", ip: A })).status));
    check("con la IP 'A' falsa: 5 pasan a la validación (400) y luego 429 (el limitador SÍ actúa en este despliegue)", seen.slice(0, 5).every((s) => s === "400") && seen[5] === "429", seen.join(","));
    const b = await http("/api/quotes", { method: "POST", ip: B });
    check("con otra IP falsa 'B' el visitante SIGUE bloqueado: la plataforma impone la IP real y no se puede evadir el límite", b.status === 429, `status ${b.status} (400 = FALSIFICABLE)`);
    const xf = await http("/api/quotes", { method: "POST", ip: fakeIp(92), headers: { "x-forwarded-for": "198.51.100.9" } });
    check("x-forwarded-for tampoco sirve para evadirlo", xf.status === 429, `status ${xf.status}`);
    const r = await http("/api/availability");
    console.log(`info  cabeceras de la plataforma: x-nf-request-id=${r.headers.get("x-nf-request-id") ? "sí" : "no"} · cache-status=${(r.headers.get("cache-status") ?? "").slice(0, 60) || "(ninguno)"}`);
  } finally {
    // No se borra ningún contador: la plataforma los registró con la IP real de esta máquina y no se puede distinguir de los de
    // otros visitantes. Expiran solos en 10 minutos y los purga la limpieza diaria (rate_limit_purge).
  }
}
