import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import AdminGate from "@/components/admin/AdminGate";
import AdminProvider from "@/components/admin/AdminProvider";
import PwaBoot from "@/components/admin/PwaBoot";
import AdminShell from "@/components/admin/AdminShell";
import { adminEnabled, hoMode } from "@/config/booking";
import { getAdminAccess } from "@/lib/auth/staff";

export const metadata: Metadata = {
  title: { default: "H&O Admin", template: "%s | H&O Admin" },
  robots: { index: false, follow: false },
  // Solo es instalable cuando el Admin está activo (demo o live).
  manifest: adminEnabled ? "/admin/manifest.webmanifest" : undefined,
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
  themeColor: "#111315",
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (hoMode !== "live") {
    return (
      <AdminProvider>
        <PwaBoot />
        <AdminShell>{children}</AdminShell>
      </AdminProvider>
    );
  }

  // LIVE: Auth dice quién eres, public.staff dice si entras. Sin acceso no se renderiza ninguna pantalla del Admin.
  await connection(); // siempre se evalúa en cada visita, nunca se prerenderiza el estado de acceso
  const access = await getAdminAccess();
  if (access.status !== "staff") {
    return (
      <Suspense>
        <PwaBoot />
        <AdminGate access={access.status === "error" ? access.reason : access.status} email={access.status === "denied" ? access.email : undefined} />
      </Suspense>
    );
  }
  return (
    <AdminProvider staff={{ name: access.displayName, email: access.email }}>
      <PwaBoot />
      <AdminShell>{children}</AdminShell>
    </AdminProvider>
  );
}
