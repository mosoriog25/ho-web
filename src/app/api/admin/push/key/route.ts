import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/server/admin-auth";
import { vapidPublicKey } from "@/lib/server/push";

// Clave pública VAPID (no es secreta). Solo la pide una persona con sesión de personal. La privada nunca sale del servidor.
export async function GET(request: Request) {
  const gate = await requireStaff(request, { write: false });
  if ("res" in gate) return gate.res;
  const key = vapidPublicKey();
  return NextResponse.json(key ? { publicKey: key } : { error: { code: "unavailable", message: "Los avisos todavía no están configurados." } }, { status: key ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
