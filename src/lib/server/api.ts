import "server-only";
import { NextResponse } from "next/server";
import { hoMode } from "@/config/booking";
import type { ApiErrorCode } from "@/lib/data/types";

// Utilidades comunes de las rutas /api públicas.

const NO_STORE = { "Cache-Control": "no-store" };

export const ok = <T>(body: T, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

export function fail(status: number, code: ApiErrorCode, message: string, fields?: Record<string, string>) {
  return NextResponse.json({ error: { code, message, ...(fields ? { fields } : {}) } }, { status, headers: NO_STORE });
}

/** Las rutas públicas solo existen en modo live; en off/demo responden 404 (como si no existieran). */
export const liveOnly = (): NextResponse | null => (hoMode === "live" ? null : new NextResponse(null, { status: 404 }));

/** Defensa básica: si el navegador declara un origen distinto del sitio, se rechaza. Sin Origin (curl, pruebas) se permite. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export const MAX_BODY_BYTES = 8 * 1024;

/** Lee JSON con tope de tamaño (se corta aunque Content-Length mienta o falte). */
export async function readJson(request: Request, maxBytes: number = MAX_BODY_BYTES): Promise<{ ok: true; data: unknown } | { ok: false; res: NextResponse }> {
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    return { ok: false, res: fail(415, "invalid", "Formato no soportado.") };
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > maxBytes) return { ok: false, res: fail(413, "invalid", "La solicitud es demasiado grande.") };

  const reader = request.body?.getReader();
  if (!reader) return { ok: false, res: fail(400, "invalid", "Falta el contenido de la solicitud.") };
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      return { ok: false, res: fail(413, "invalid", "La solicitud es demasiado grande.") };
    }
    chunks.push(value);
  }
  try {
    return { ok: true, data: JSON.parse(Buffer.concat(chunks).toString("utf8")) };
  } catch {
    return { ok: false, res: fail(400, "invalid", "No pudimos leer la solicitud.") };
  }
}

/** Registro de errores sin datos personales: solo código y mensaje técnico corto. */
export const logError = (where: string, e: { code?: string; message?: string } | unknown) => {
  const err = e as { code?: string; message?: string };
  console.error(`[${where}]`, err?.code ?? "", String(err?.message ?? e).slice(0, 160));
};
