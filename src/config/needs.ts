import { serviceById, type ServiceId } from "./services";

// "¿Qué necesita tu auto?": problemas de la persona (no servicios nuevos) que llevan al paso correcto.
// Cada uno apunta a un flujo real y se valida contra las capacidades de src/config/services.ts.
export type NeedAction =
  | { kind: "agendar"; service: ServiceId }
  | { kind: "cotizar"; service: ServiceId }
  | { kind: "whatsapp" };

export type Need = { id: string; text: string; icon: "warning" | "noise" | "wrench" | "crash" | "sell" | "question"; label: string; action: NeedAction };

export const needs: Need[] = [
  { id: "luz", text: "Se prendió una luz en el tablero", icon: "warning", label: "Pedir hora", action: { kind: "agendar", service: "reparaciones" } },
  { id: "ruido", text: "Mi auto hace un ruido", icon: "noise", label: "Pedir hora", action: { kind: "agendar", service: "reparaciones" } },
  { id: "mantencion", text: "Necesito mantención", icon: "wrench", label: "Pedir hora", action: { kind: "agendar", service: "mantencion" } },
  { id: "choque", text: "Tengo un choque o un rayón", icon: "crash", label: "Cotizar con fotos", action: { kind: "cotizar", service: "carroceria-pintura" } },
  { id: "vender", text: "Quiero vender mi auto", icon: "sell", label: "Cotizar", action: { kind: "cotizar", service: "consignacion" } },
  { id: "no-se", text: "No sé qué tiene", icon: "question", label: "Escribirnos", action: { kind: "whatsapp" } },
];

if (process.env.NODE_ENV !== "production") {
  for (const n of needs) {
    if (n.action.kind === "whatsapp") continue;
    const s = serviceById(n.action.service);
    if (!s || (n.action.kind === "agendar" && !s.bookable) || (n.action.kind === "cotizar" && !s.quotable)) {
      throw new Error(`needs.ts: "${n.id}" apunta a un servicio que no admite ${n.action.kind}`);
    }
  }
}
