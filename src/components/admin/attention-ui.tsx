"use client";

import { CalendarCheck, CheckCircle, Clock, Wrench, XCircle } from "@phosphor-icons/react";
import { attentionLabel } from "@/lib/attentions";
import type { AttentionStatus } from "@/lib/data/types";

// Cada estado se distingue por COLOR + ETIQUETA + ICONO (nunca solo por color).
// Colores suaves, en línea con la paleta del Admin (carbon / orange / mist): fondo claro, borde y texto oscuro del mismo tono.
export const attentionTone: Record<AttentionStatus, { chip: string; card: string; dot: string }> = {
  pendiente: { chip: "border-[#d9a400] bg-[#fff6d6] text-[#6b4f00]", card: "border-l-[#d9a400] bg-[#fffbea]", dot: "bg-[#d9a400]" },
  confirmada: { chip: "border-[#2f6fcb] bg-[#e6f0ff] text-[#133f80]", card: "border-l-[#2f6fcb] bg-[#f1f6ff]", dot: "bg-[#2f6fcb]" },
  en_proceso: { chip: "border-[#7c4ddb] bg-[#f0e9ff] text-[#4a1f99]", card: "border-l-[#7c4ddb] bg-[#f7f3ff]", dot: "bg-[#7c4ddb]" },
  finalizada: { chip: "border-[#2a9157] bg-[#e3f6ea] text-[#0f5a2f]", card: "border-l-[#2a9157] bg-[#f0faf4]", dot: "bg-[#2a9157]" },
  cancelada: { chip: "border-dashed border-[#c8372d] bg-[#fdeceb] text-[#a3261d]", card: "border-l-[#c8372d] bg-[#fef5f4]", dot: "bg-[#c8372d]" },
};
export const attentionIcon = { pendiente: Clock, confirmada: CalendarCheck, en_proceso: Wrench, finalizada: CheckCircle, cancelada: XCircle } as const;

export function AttentionChip({ status, small }: { status: AttentionStatus; small?: boolean }) {
  const Icon = attentionIcon[status];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border-2 font-bold uppercase tracking-[0.05em] ${small ? "px-2 py-px text-[0.6875rem]" : "px-3 py-1 text-[0.8125rem]"} ${attentionTone[status].chip}`}>
      <Icon size={small ? 12 : 16} weight="bold" aria-hidden="true" /> {attentionLabel[status]}
    </span>
  );
}
