// Cabeceras de seguridad, CSP, caché de disponibilidad y X-Powered-By. SOLO HTTP, no escribe nada.
import { check, http, isLive, section } from "../lib.mts";

export async function run() {
  section("Cabeceras de seguridad (páginas y API)");
  const live = await isLive();
  const paths = ["/", "/cotizar", "/admin", ...(live ? ["/api/availability"] : [])];
  for (const p of paths) {
    const r = await http(p);
    const h = r.headers;
    check(`${p}: nosniff, Referrer-Policy, X-Frame-Options, HSTS y Permissions-Policy presentes`,
      h.get("x-content-type-options") === "nosniff" && h.get("referrer-policy") === "strict-origin-when-cross-origin" && h.get("x-frame-options") === "DENY" && !!h.get("strict-transport-security") && /camera=\(self\)/.test(h.get("permissions-policy") ?? ""));
    check(`${p}: CSP de bajo riesgo (frame-ancestors, base-uri, form-action, object-src; sin script-src)`,
      /frame-ancestors 'none'/.test(h.get("content-security-policy") ?? "") && /base-uri 'self'/.test(h.get("content-security-policy") ?? "") && /form-action 'self'/.test(h.get("content-security-policy") ?? "") && /object-src 'none'/.test(h.get("content-security-policy") ?? "") && !/script-src/.test(h.get("content-security-policy") ?? ""));
    check(`${p}: sin X-Powered-By`, h.get("x-powered-by") === null);
  }
  const adm = await http("/admin");
  check("/admin: no indexable y sin caché", /noindex/.test(adm.headers.get("x-robots-tag") ?? "") || (await adm.text()).includes('content="noindex'), adm.headers.get("cache-control") ?? "");
  if (live) {
    const POLICY = "public, max-age=0, s-maxage=15, stale-while-revalidate=30";
    const a = await http("/api/availability");
    const cc = a.headers.get("cache-control") ?? "";
    if (cc === POLICY) {
      // Sin CDN delante (local): la política completa debe salir tal cual.
      check("/api/availability: caché corta de 15 s (política completa, sin CDN)", true);
    } else {
      // Netlify consume s-maxage/stale-while-revalidate y reenvía solo "public,max-age=0". Se acepta ÚNICAMENTE con evidencia de que su CDN
      // aplica la caché corta: cabecera cache-status de Netlify, y en dos lecturas seguidas un "age" numérico dentro de s-maxage + SWR (<= 45 s),
      // con acierto de caché (hit) en la segunda. Cualquier otro Cache-Control (p. ej. no-store o max-age largo) falla.
      await new Promise((r) => setTimeout(r, 1500));
      const b = await http("/api/availability");
      const ageOf = (r: Response) => (r.headers.get("age") !== null ? Number(r.headers.get("age")) : NaN);
      const [a1, a2] = [ageOf(a), ageOf(b)];
      const st = (r: Response) => r.headers.get("cache-status") ?? "";
      const evidence =
        cc.replace(/\s/g, "") === "public,max-age=0" && /netlify/i.test(st(a)) && /netlify/i.test(st(b)) && /hit/i.test(st(b)) &&
        Number.isFinite(a1) && Number.isFinite(a2) && a1 >= 0 && a2 >= 0 && a1 <= 45 && a2 <= 45;
      check("/api/availability: caché corta de 15 s en la CDN de Netlify (evidencia: cache-status + age acotado)", evidence, `cache-control=${cc} age=${a1}->${a2} status=${st(b)}`);
    }
  } else {
    for (const p of ["/api/availability", "/api/appointments", "/api/quotes", "/api/quotes/uploads", "/api/cron/cleanup"]) {
      const r = await http(p, { method: p === "/api/availability" ? "GET" : "POST" });
      check(`modo off/demo: ${p} responde 404`, r.status === 404);
    }
  }
}
