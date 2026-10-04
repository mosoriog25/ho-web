import { NextResponse, type NextRequest } from "next/server";
import { hoMode } from "@/config/booking";
import { refreshSession } from "@/lib/supabase/proxy";

// Solo actúa en modo "live". En "off" y "demo" no hace nada.
export async function proxy(request: NextRequest) {
  if (hoMode !== "live") return NextResponse.next();
  return refreshSession(request);
}

export const config = { matcher: ["/admin/:path*", "/auth/:path*"] };
