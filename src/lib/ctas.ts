import { bookingEnabled } from "@/config/booking";
import type { ServiceId } from "@/config/services";

export type CtaKind = "agendar" | "cotizar";

/** Destino de Agendar/Cotizar. Con el sistema apagado (modo off) se degrada a lo que funciona hoy. */
export function ctaHref(kind: CtaKind, service?: ServiceId): string | null {
  if (!bookingEnabled) return null;
  const base = kind === "agendar" ? "/agendar" : "/cotizar";
  return service ? `${base}?servicio=${service}` : base;
}
