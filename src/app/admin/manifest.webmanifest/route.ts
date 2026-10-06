// Manifiesto de la app instalable "H&O Admin". Solo cubre /admin: la web pública no se instala como app.
export const dynamic = "force-static";

export function GET() {
  const manifest = {
    id: "/admin",
    name: "H&O Motors Admin",
    short_name: "H&O Admin",
    description: "Agenda, solicitudes, cotizaciones y clientes de H&O Motors, servicio automotriz.",
    lang: "es-CL",
    dir: "ltr",
    start_url: "/admin?source=pwa",
    scope: "/admin",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#111315",
    background_color: "#111315",
    prefer_related_applications: false,
    categories: ["business", "productivity"],
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
