import { NextResponse, type NextRequest } from "next/server";
import { hoMode } from "@/config/booking";
import { refreshSession } from "@/lib/supabase/proxy";

// Solo actúa en modo "live". En "off" y "demo" no hace nada.
export async function proxy(request: NextRequest) {
  if (hoMode !== "live") return NextResponse.next();
  // El manifiesto y el service worker no llevan datos ni sesión: no se consulta Auth para servirlos.
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/sw.js" || pathname === "/admin/manifest.webmanifest") return NextResponse.next();
  return refreshSession(request);
}

export const config = { matcher: ["/admin/:path*", "/auth/:path*"] };
