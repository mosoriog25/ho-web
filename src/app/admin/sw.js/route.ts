// Service worker de H&O Admin (alcance /admin). Estrategia deliberadamente mínima y segura:
//  * NO guarda nada en caché: ni páginas, ni datos, ni fotos, ni respuestas de la API. Nada de clientes queda disponible sin conexión.
//  * Solo intercepta navegaciones: si la red falla, muestra una página que dice que H&O Admin necesita conexión.
//  * Al activarse borra cualquier caché que hubiera (por si una versión anterior guardó algo).
//  * No hay sincronización offline: las acciones se hacen siempre en línea.
//  * Avisos push: el aviso es genérico (el servidor nunca manda nombres, teléfonos ni patentes) y solo lleva la ruta a abrir.
//    Siempre muestra una notificación (obligatorio en iPhone y Android: no hay avisos silenciosos).
export const dynamic = "force-static";

const OFFLINE_HTML = `<!doctype html><html lang="es-CL"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#111315"><title>Sin conexión | H&amp;O Admin</title><style>*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px;background:#111315;color:#fff;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center}main{max-width:26rem}h1{font-size:1.75rem;line-height:1.1;margin:0 0 .75rem}p{font-size:1.125rem;line-height:1.5;color:#e7e7e4;margin:0 0 1.5rem}button{min-height:4rem;width:100%;border:0;border-radius:.5rem;background:#ff4b16;color:#111315;font:700 1.125rem system-ui,sans-serif}button:focus-visible{outline:3px solid #fff;outline-offset:3px}.dot{display:inline-block;width:.75rem;height:.75rem;border-radius:50%;background:#ff4b16;margin-bottom:1rem}</style></head><body><main><span class="dot" aria-hidden="true"></span><h1>Sin conexión</h1><p>H&amp;O Admin necesita internet para mostrar y guardar los datos. Por seguridad no se guarda nada de tus clientes en este teléfono.</p><button type="button" onclick="location.reload()">Reintentar</button></main></body></html>`;

const SW = `
const OFFLINE_HTML = ${JSON.stringify(OFFLINE_HTML)};
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = {}; }
  const title = typeof d.title === "string" && d.title ? d.title.slice(0, 80) : "Nuevo aviso en H&O";
  const body = typeof d.body === "string" ? d.body.slice(0, 120) : "";
  const url = typeof d.url === "string" && /^\\/admin(\\/|$)/.test(d.url) ? d.url : "/admin";
  const tag = typeof d.tag === "string" ? d.tag.slice(0, 64) : undefined;
  event.waitUntil(self.registration.showNotification(title, { body, tag, data: { url }, icon: "/pwa/icon-192.png", badge: "/pwa/icon-192.png", lang: "es-CL" }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const raw = event.notification.data && event.notification.data.url;
  const path = typeof raw === "string" && /^\\/admin(\\/|$)/.test(raw) ? raw : "/admin";
  const target = new URL(path, self.location.origin).href;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      if (!c.url.startsWith(self.location.origin + "/admin")) continue;
      try { await c.focus(); if ("navigate" in c) { await c.navigate(target); } return; } catch (e) { /* se abre una ventana nueva */ }
    }
    await self.clients.openWindow(target);
  })());
});
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(() => new Response(OFFLINE_HTML, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } })),
  );
});
`;

export function GET() {
  return new Response(SW, {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "no-cache",
      "Service-Worker-Allowed": "/admin",
    },
  });
}
