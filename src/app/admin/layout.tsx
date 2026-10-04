import type { Metadata, Viewport } from "next";
import AdminProvider from "@/components/admin/AdminProvider";
import AdminShell from "@/components/admin/AdminShell";
import { bookingEnabled } from "@/config/booking";

export const metadata: Metadata = {
  title: { default: "H&O Admin", template: "%s | H&O Admin" },
  robots: { index: false, follow: false },
  // Solo es instalable cuando el Admin está activo (hoy, en modo demo).
  manifest: bookingEnabled ? "/admin/manifest.webmanifest" : undefined,
  applicationName: "H&O Admin",
  icons: { icon: [{ url: "/pwa/icon-192.png", sizes: "192x192", type: "image/png" }], apple: [{ url: "/pwa/apple-touch-icon.png", sizes: "180x180" }] },
  appleWebApp: { capable: true, title: "H&O Admin", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false, email: false, address: false }, // los teléfonos ya son enlaces propios
  other: { "mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // respeta la zona segura del iPhone (notch, Dynamic Island, barra inferior)
  themeColor: "#020B12",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminProvider>
      <AdminShell>{children}</AdminShell>
    </AdminProvider>
  );
}
