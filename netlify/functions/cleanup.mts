// Función PROGRAMADA de Netlify: cada día llama a /api/cron/cleanup (limpieza de fotos huérfanas y de contadores vencidos).
// Netlify solo ejecuta las funciones programadas en deploys de PRODUCCIÓN (no en branch deploys ni deploy previews); la ruta
// se puede probar a mano antes. No requiere cambios en netlify.toml: la programación va en `config`.
//
// Variables de Netlify (solo servidor, secretas): CRON_SECRET. Opcional: CLEANUP_BASE_URL (si URL no apunta al sitio principal).
export default async function cleanup() {
  const base = (process.env.CLEANUP_BASE_URL ?? process.env.URL ?? "").replace(/\/$/, "");
  const secret = process.env.CRON_SECRET;
  if (!base || !secret) {
    throw new Error("cleanup: falta la URL del sitio (URL o CLEANUP_BASE_URL) o CRON_SECRET");
  }
  const res = await fetch(`${base}/api/cron/cleanup`, { method: "POST", headers: { Authorization: `Bearer ${secret}` } });
  const body = (await res.text()).slice(0, 600); // solo cantidades; nunca datos personales
  console.log(`[cleanup] ${res.status} ${body}`);
  if (!res.ok) throw new Error(`cleanup: la ruta respondió ${res.status}`); // que quede como fallo visible en Netlify
}

export const config = { schedule: "@daily" };
