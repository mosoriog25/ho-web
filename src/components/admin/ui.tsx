"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { CalendarCheck, Car, CheckCircle, Clock, Wrench, XCircle } from "@phosphor-icons/react";
import { X } from "@phosphor-icons/react";
import { serviceById } from "@/config/services";
import type { Appointment, AppointmentStatus, QuoteStatus } from "@/lib/data/types";

// ------------------------------------------------------------- lenguaje cotidiano
export const statusLabel: Record<AppointmentStatus, string> = {
  pendiente: "Por confirmar",
  confirmada: "Confirmada",
  en_servicio: "En el taller",
  completada: "Terminada",
  cancelada: "Cancelada",
};
export const quoteLabel: Record<QuoteStatus, string> = { nueva: "Nueva", en_revision: "En revisión", respondida: "Respondida" };

const chipStyle: Record<AppointmentStatus, string> = {
  pendiente: "bg-gold text-navy-950",
  confirmada: "border border-ivory/50 text-ivory",
  en_servicio: "border border-gold text-gold-light",
  completada: "border border-silver/40 text-silver",
  cancelada: "border border-[#ffb3a8]/50 text-[#ffb3a8]",
};
const chipIcon = { pendiente: Clock, confirmada: CalendarCheck, en_servicio: Wrench, completada: CheckCircle, cancelada: XCircle } as const;

export function StatusChip({ status }: { status: AppointmentStatus }) {
  const Icon = chipIcon[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ${chipStyle[status]}`}>
      <Icon size={16} weight="bold" aria-hidden="true" /> {statusLabel[status]}
    </span>
  );
}

// ------------------------------------------------------------- botones
export const btnPrimary = "press [&_svg]:shrink-0 inline-flex min-h-16 w-full items-center justify-center gap-3 rounded-md bg-gold px-5 text-lg font-bold text-navy-950 hover:bg-gold-light disabled:opacity-50";
export const btnOutline = "press [&_svg]:shrink-0 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-md border-2 border-gold/70 px-4 text-base font-bold text-ivory hover:bg-gold hover:text-navy-950";
export const btnDanger = "press [&_svg]:shrink-0 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-md border-2 border-[#ffb3a8]/50 px-4 text-base font-bold text-[#ffb3a8] hover:bg-[#ffb3a8]/10";

// ------------------------------------------------------------- fila de reserva (Hoy, Agenda, Cliente)
export function AppointmentRow({ a, highlight, showDate }: { a: Appointment; highlight?: boolean; showDate?: string }) {
  const svc = serviceById(a.serviceId);
  return (
    <Link
      href={`/admin/solicitud/${a.id}`}
      className={`press flex min-h-24 items-start gap-4 rounded-md border px-4 py-4 hover:bg-navy-800 ${highlight ? "border-gold bg-navy-800" : "border-gold/25 bg-navy-900"}`}
    >
      <div className="w-[4.25rem] shrink-0 text-center">
        <p className="font-display text-2xl font-bold leading-none">{a.time}</p>
        {showDate && <p className="mt-1 text-sm text-silver">{showDate}</p>}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-lg font-bold leading-snug">{a.customer.name.replace(/\s*\(demo\)/i, "")}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-base text-silver"><Car size={18} aria-hidden="true" className="shrink-0" /> {a.vehicle.brand} {a.vehicle.model}</p>
        <p className="text-base text-silver">{svc?.title}</p>
        <div className="mt-2"><StatusChip status={a.status} /></div>
      </div>
    </Link>
  );
}

// ------------------------------------------------------------- hoja inferior (diálogo nativo)
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className="m-auto max-h-[92dvh] w-[min(30rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-md border border-gold/40 bg-navy-900 p-0 text-ivory shadow-2xl shadow-black/60 backdrop:bg-navy-950/80 backdrop:backdrop-blur-sm max-sm:mb-0 max-sm:mt-auto max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none"
    >
      {open && (
        <div
          className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6"
          onFocusCapture={(e) => {
            // Con el teclado del teléfono abierto, el campo enfocado se acerca al centro para no quedar tapado.
            const t = e.target as HTMLElement;
            if (t.matches("input, textarea, select")) window.setTimeout(() => t.scrollIntoView({ block: "center", behavior: "smooth" }), 300);
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <h2 className="font-display text-xl font-bold">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Cerrar" className="press -mr-2 -mt-2 inline-flex size-12 shrink-0 items-center justify-center rounded-md text-silver hover:text-gold-light"><X size={24} /></button>
          </div>
          <div className="mt-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function EmptyState({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-gold/30 px-5 py-8 text-center">
      <p className="font-display text-xl font-bold">{title}</p>
      {text && <p className="mx-auto mt-2 max-w-sm text-base text-silver">{text}</p>}
      {children && <div className="mt-5 flex justify-center">{children}</div>}
    </div>
  );
}

export const cleanName = (n: string) => n.replace(/\s*\(demo\)/i, "");
