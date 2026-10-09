import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { liveOnly } from "@/lib/server/api";
import { dispatchPush } from "@/lib/server/push";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

// Barrido de reintentos de avisos pendientes. Protegido con CRON_SECRET (igual que la limpieza). Sin autorización no envía nada.
const sha = (v: string) => createHash("sha256").update(v).digest();
const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const off = liveOnly();
  if (off) return off;
  const expected = process.env.CRON_SECRET;
  if (!expected) return NextResponse.json({ error: "No configurado." }, { status: 503, headers: noStore });
  const header = request.headers.get("authorization");
  if (!header) return NextResponse.json({ error: "Falta autorización." }, { status: 401, headers: { ...noStore, "WWW-Authenticate": "Bearer" } });
  const given = /^Bearer (.+)$/.exec(header)?.[1];
  if (!given || !timingSafeEqual(sha(given), sha(expected))) return NextResponse.json({ error: "Prohibido." }, { status: 403, headers: noStore });
  const db = createSupabaseServiceClient();
  if (!db) return NextResponse.json({ error: "Servicio no disponible." }, { status: 503, headers: noStore });
  return NextResponse.json(await dispatchPush(db, undefined, 25), { headers: noStore });
}

export async function GET(request: Request) {
  if (process.env.VERCEL !== "1") return new NextResponse(null, { status: 405, headers: { Allow: "POST", ...noStore } });
  return POST(request);
}
