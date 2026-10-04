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
    const a = await http("/api/availability");
    check("/api/availability: caché corta de 15 s en la CDN", a.headers.get("cache-control") === "public, max-age=0, s-maxage=15, stale-while-revalidate=30");
  } else {
    for (const p of ["/api/availability", "/api/appointments", "/api/quotes", "/api/quotes/uploads", "/api/cron/cleanup"]) {
      const r = await http(p, { method: p === "/api/availability" ? "GET" : "POST" });
      check(`modo off/demo: ${p} responde 404`, r.status === 404);
    }
  }
}
