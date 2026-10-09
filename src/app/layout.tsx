import type { Metadata, Viewport } from "next";
import { Archivo, Inter } from "next/font/google";
import "./globals.css";
import { ContactChooserProvider } from "@/components/ContactChooser";
import { business, contacts } from "@/config/business";

// Inter (texto corrido) no se precarga: el Hero (LCP) es una imagen y la fuente de titulares (Archivo) sí se precarga.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap", preload: false });
// Archivo variable con eje de ancho (wdth): los titulares de la web pública usan la versión ancha (stretch-wide).
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

const title = "H&O Motors | Servicio automotriz integral en Santiago";
const description =
  "Un auto, muchas necesidades, un solo contacto. Mecánica, revisión técnica, carrocería y pintura, electricidad y vidrios, coordinados por H&O.";

export const metadata: Metadata = {
  metadataBase: new URL(business.domain),
  title: "H&O Motors | Servicio Automotriz",
  description,
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  // Favicon con URLs estables (sin hash) y tamaños múltiplos de 48 px, según las pautas de Google Search.
  // El Admin define sus propios iconos en su layout.
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/favicon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title,
    description,
    url: business.domain,
    siteName: business.name,
    locale: "es_CL",
    type: "website",
    images: [{ url: "/images/ho/og/og-ho.jpg", width: 1200, height: 630, alt: "H&O Motors, servicio automotriz: trabajos reales de revisión técnica, mecánica y vidrios" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F7F7F4",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "AutomotiveBusiness",
  name: business.name,
  url: business.domain,
  contactPoint: contacts.map((c) => ({
    "@type": "ContactPoint",
    name: c.name,
    telephone: c.phone,
    contactType: "customer service",
    areaServed: "CL",
    availableLanguage: "es",
  })),
  email: business.email,
  areaServed: "Santiago, Chile",
  sameAs: [business.instagramUrl],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CL" className={`${inter.variable} ${archivo.variable}`}>
      <body className="font-sans antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <ContactChooserProvider>{children}</ContactChooserProvider>
      </body>
    </html>
  );
}
