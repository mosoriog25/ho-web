import type { Metadata, Viewport } from "next";
import { Archivo, Inter } from "next/font/google";
import "./globals.css";
import { ContactChooserProvider } from "@/components/ContactChooser";
import { business, contacts } from "@/config/business";

// Inter (texto corrido) no se precarga: el Hero (LCP) es una imagen y la fuente de titulares (Archivo) sí se precarga.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap", preload: false });
const archivo = Archivo({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-archivo", display: "swap" });

const title = "H&O Servicio Automotriz | Mantención y Reparación";
const description =
  "Servicio automotriz, mantención, reparaciones, revisiones técnicas, consignación y lavado de autos.";

export const metadata: Metadata = {
  metadataBase: new URL(business.domain),
  title,
  description,
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    title,
    description,
    url: business.domain,
    siteName: business.name,
    locale: "es_CL",
    type: "website",
    images: [{ url: "/images/hero/taller.webp", width: 923, height: 691, alt: "Taller H&O Servicio Automotriz" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#020B12",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "AutoRepair",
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
