import { bookingEnabled, quoteEnabled } from "@/config/booking";
import type { ServiceId } from "@/config/services";

export type CtaKind = "agendar" | "cotizar";

/** Destino de Agendar/Cotizar. Con una función apagada se degrada a lo que funciona hoy (contacto por WhatsApp). */
export function ctaHref(kind: CtaKind, service?: ServiceId): string | null {
  if (!(kind === "agendar" ? bookingEnabled : quoteEnabled)) return null;
  const base = kind === "agendar" ? "/agendar" : "/cotizar";
  return service ? `${base}?servicio=${service}` : base;
}
