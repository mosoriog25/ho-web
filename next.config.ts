import type { NextConfig } from "next";

// Cabeceras de seguridad (G5.1). CSP de BAJO RIESGO: solo directivas que no restringen scripts ni estilos
// (no hay default-src ni script-src: eso exigiría nonces y una refactorización mayor; queda para más adelante).
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // La cámara del teléfono para las fotos de cotización funciona por <input type="file">, no por getUserMedia.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "X-Frame-Options", value: "DENY" }, // respaldo de frame-ancestors para navegadores antiguos
  { key: "Strict-Transport-Security", value: "max-age=31536000" }, // sin includeSubDomains ni preload hasta decidir el dominio
  { key: "Content-Security-Policy", value: "base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'" },
];

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/admin/budgets/*/pdf": ["./public/images/brand/logo-ho-motors-carbon.png"],
  },
  poweredByHeader: false, // no anunciar "X-Powered-By: Next.js"
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  images: {
    // Calidades permitidas para next/image (la foto del Hero usa 55; el resto, 75 por defecto).
    qualities: [55, 75],
    formats: ["image/avif", "image/webp"],
  },
};

export default nextConfig;
