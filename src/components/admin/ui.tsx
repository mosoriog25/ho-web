"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarCheck, CheckCircle, Clock, Wrench, XCircle } from "@phosphor-icons/react";
import { X } from "@phosphor-icons/react";
import { serviceById } from "@/config/services";
import type { Appointment, AppointmentStatus, Quote, QuoteStatus } from "@/lib/data/types";
import { confirmedLabel, fmtWhen, respondedLabel } from "@/lib/quote-tracking";
import { useAdminData } from "@/lib/data/use-admin";
import { formatPlate } from "@/lib/validation";

// =============================================================================
// Sistema visual de H&O Admin V2.
// Fondo Warm White, tarjetas blancas, texto Carbon, grises para lo secundario.
// El naranja (#FF4B16) es SOLO acento: lo que necesita atención o la acción principal.
// Texto sobre naranja: siempre Carbon (el blanco no alcanza contraste).
// =============================================================================

// ------------------------------------------------------------- lenguaje cotidiano
export const statusLabel: Record<AppointmentStatus, string> = {
  pendiente: "Por confirmar",
  confirmada: "Confirmada",
  en_servicio: "En taller",
  completada: "Terminada",
  cancelada: "Cancelada",
};
export const quoteLabel: Record<QuoteStatus, string> = { nueva: "Nueva", en_revision: "En revisión", respondida: "Respondida", confirmada: "Confirmada" };

// Cada estado se distingue por TEXTO + ICONO + forma/peso, no solo por color.
const chipStyle: Record<AppointmentStatus, string> = {
  pendiente: "border-2 border-orange bg-white text-carbon", // hay algo que hacer: borde naranja + barra lateral en la tarjeta
  confirmada: "border-2 border-carbon bg-white text-carbon",
  en_servicio: "bg-carbon text-white",
  completada: "border border-mist bg-mist/60 text-graphite",
  cancelada: "border-2 border-dashed border-[#b42318] bg-white text-[#b42318]",
};
const chipIcon = { pendiente: Clock, confirmada: CalendarCheck, en_servicio: Wrench, completada: CheckCircle, cancelada: XCircle } as const;

export function StatusChip({ status }: { status: AppointmentStatus }) {
  const Icon = chipIcon[status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.75rem] font-bold uppercase tracking-[0.04em] ${chipStyle[status]}`}>
      <Icon size={16} weight="bold" aria-hidden="true" /> {statusLabel[status]}
    </span>
  );
}

export function QuoteChip({ status }: { status: QuoteStatus }) {
  const style = status === "nueva" ? "bg-orange text-carbon" : status === "en_revision" ? "border-2 border-carbon bg-white text-carbon" : status === "confirmada" ? "bg-carbon text-white" : "border border-mist bg-mist/60 text-graphite";
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.75rem] font-bold uppercase tracking-[0.04em] ${style}`}>{status === "confirmada" && <CheckCircle size={16} weight="bold" aria-hidden="true" />}{quoteLabel[status]}</span>;
}

// ------------------------------------------------------------- botones (mínimo 56 px de alto)
const btn = "press [&_svg]:shrink-0 inline-flex items-center justify-center gap-2.5 rounded-lg text-base font-bold disabled:opacity-50";
export const btnPrimary = `${btn} min-h-16 w-full bg-orange px-5 text-lg text-carbon hover:bg-[#ff6236]`;
export const btnOutline = `${btn} min-h-14 w-full border-2 max-lg:border max-lg:border-carbon/30 border-carbon bg-white px-4 text-carbon hover:bg-carbon hover:text-white`;
export const btnDanger = `${btn} min-h-14 w-full border-2 max-lg:border border-[#b42318] bg-white px-4 text-[#b42318] hover:bg-[#b42318] hover:text-white`;
export const btnGhost = `${btn} min-h-12 px-4 text-graphite hover:text-carbon`;
/** Enlace de texto subrayado, para acciones secundarias ("Ver ficha del cliente"). */
export const linkText = "press inline-flex min-h-12 items-center justify-center gap-2 text-base font-bold text-carbon underline decoration-orange decoration-2 underline-offset-4";

// ------------------------------------------------------------- formularios
export const inputCls = "mt-2 block min-h-14 w-full rounded-lg border-2 border-steel bg-white px-4 text-lg text-carbon placeholder:text-graphite/70 focus:border-carbon aria-[invalid=true]:border-[#b42318]";
export const fieldCls = inputCls;

export function Field({ id, label, optional, hint, error, children }: { id: string; label: string; optional?: boolean; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="text-base font-bold">
        {label} {optional && <span className="font-normal text-graphite">(opcional)</span>}
      </label>
      {hint && <p id={`${id}-hint`} className="mt-1 text-base text-graphite">{hint}</p>}
      {children}
      {error && <p id={`${id}-error`} role="alert" className="mt-1.5 text-base font-semibold text-[#b42318]">{error}</p>}
    </div>
  );
}

// ------------------------------------------------------------- piezas de pantalla
export const card = "rounded-xl border border-mist bg-white";

/** Título de pantalla. `kicker` = línea pequeña encima; `children` = acciones a la derecha. */
export function PageHeader({ title, kicker, sub, children }: { title: string; kicker?: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        {kicker && <p className="text-[0.6875rem] font-bold uppercase tracking-[0.1em] text-graphite sm:text-[0.75rem] sm:tracking-[0.2em]">{kicker}</p>}
        <h1 className="font-display text-[1.75rem] font-extrabold leading-[1.05] tracking-[-0.02em] sm:text-4xl">{title}</h1>
        {sub && <p className="mt-1 text-base text-graphite sm:text-lg">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

/** Título de sección con contador y punto naranja opcional. */
export function SectionTitle({ id, children, count, attention, right }: { id?: string; children: React.ReactNode; count?: number; attention?: boolean; right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 id={id} className="flex min-w-0 items-center gap-2 font-display text-[1.0625rem] font-extrabold uppercase tracking-[0.02em] sm:gap-2.5 sm:text-xl">
        {attention && <span aria-hidden="true" className="size-2.5 rounded-full bg-orange" />}
        {children}
        {count !== undefined && <span className="rounded-full bg-carbon px-2 py-px text-[0.8125rem] font-bold leading-5 text-white sm:px-2.5 sm:text-sm">{count}</span>}
      </h2>
      {right}
    </div>
  );
}

export function BackButton({ onClick, href, label = "Volver" }: { onClick?: () => void; href?: string; label?: string }) {
  const cls = "press inline-flex min-h-12 items-center gap-2 self-start rounded-lg pr-3 text-base font-bold text-carbon";
  return href ? (
    <Link href={href} className={cls}><ArrowLeft size={20} weight="bold" aria-hidden="true" /> {label}</Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}><ArrowLeft size={20} weight="bold" aria-hidden="true" /> {label}</button>
  );
}

export function PlateChip({ plate }: { plate: string }) {
  return <span className="inline-block rounded border-[1.5px] border-carbon bg-white px-1.5 py-px font-display text-[0.8125rem] font-extrabold tracking-[0.12em] sm:text-[0.9375rem] text-carbon">{formatPlate(plate)}</span>;
}

/** Dato con etiqueta (pantalla de solicitud y cotización). */
export function Info({ k, v, big, extra }: { k: string; v: string; big?: boolean; extra?: React.ReactNode }) {
  return (
    <div>
      <p className="text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-graphite">{k}</p>
      <p className={big ? "font-display text-2xl font-extrabold leading-tight" : "text-xl font-semibold leading-snug"}>{v}</p>
      {extra && <div className="mt-1.5">{extra}</div>}
    </div>
  );
}

/** "Resp. Diego": quién está a cargo. No muestra nada si el trabajo no tiene responsable. */
export function AssigneeTag({ a }: { a: Appointment }) {
  const { team } = useAdminData();
  const name = a.assignedTo ? team.find((m) => m.id === a.assignedTo)?.name : undefined;
  if (!name) return null;
  return <span className="inline-flex items-center gap-1.5 text-[0.8125rem] font-bold text-graphite"><span aria-hidden="true" className="grid size-5 place-items-center rounded-full bg-carbon text-[0.6875rem] font-extrabold text-white">{name.charAt(0).toUpperCase()}</span>Resp. {name}</span>;
}

// ------------------------------------------------------------- tarjeta de trabajo (Hoy, Agenda, Cliente)
/** HORA · AUTO · CLIENTE · SERVICIO · ESTADO, y debajo la acción (`actions`). Toda la parte superior abre la solicitud. */
export function JobCard({ a, highlight, showDate, actions }: { a: Appointment; highlight?: boolean; showDate?: string; actions?: React.ReactNode }) {
  const svc = serviceById(a.serviceId);
  const attention = a.status === "pendiente";
  return (
    <div className={`overflow-hidden rounded-xl border bg-white ${highlight ? "border-carbon shadow-[0_0_0_1px_var(--color-carbon)]" : "border-mist"} ${attention ? "border-l-[6px] border-l-orange" : ""}`}>
      <Link href={`/admin/solicitud/${a.id}`} className="press flex items-start gap-4 px-4 py-4 hover:bg-warm">
        <div className="w-[4.25rem] shrink-0">
          <p className="font-display text-[1.625rem] font-extrabold leading-none tracking-[-0.02em]">{a.time}</p>
          {showDate && <p className="mt-1.5 text-[0.8125rem] font-bold uppercase leading-tight text-graphite">{showDate}</p>}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xl font-extrabold leading-tight">{a.vehicle.brand} {a.vehicle.model}</p>
          <p className="mt-0.5 text-base font-semibold text-graphite">{cleanName(a.customer.name)}</p>
          <p className="text-base text-graphite">{svc?.title}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2"><StatusChip status={a.status} /><PlateChip plate={a.vehicle.plate} /></div>
          {a.assignedTo && <div className="mt-2"><AssigneeTag a={a} /></div>}
        </div>
      </Link>
      {actions && <div className="border-t border-mist px-4 py-3">{actions}</div>}
    </div>
  );
}
/** Compatibilidad: fila sin acciones. */
export const AppointmentRow = JobCard;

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
      className="admin-root admin-sheet m-auto max-h-[92dvh] w-[min(30rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-xl bg-white p-0 text-carbon shadow-2xl shadow-black/30 backdrop:bg-carbon/60 max-sm:mb-0 max-sm:mt-auto max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none"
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
          <span aria-hidden="true" className="mx-auto -mt-2 mb-3 block h-1.5 w-10 rounded-full bg-mist sm:hidden" />
          <div className="flex items-start justify-between gap-4">
            <h2 className="font-display text-2xl font-extrabold leading-tight">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Cerrar" className="press -mr-2 -mt-2 inline-flex size-12 shrink-0 items-center justify-center rounded-lg text-graphite hover:text-carbon"><X size={24} /></button>
          </div>
          <div className="mt-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}

/** Diálogo de confirmación para acciones que no se deshacen solas (rechazar, cancelar). */
export function ConfirmDialog({ open, onClose, onConfirm, title, text, confirmLabel, cancelLabel = "No, volver" }: { open: boolean; onClose: () => void; onConfirm: () => void | Promise<void>; title: string; text: string; confirmLabel: string; cancelLabel?: string }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="text-lg text-graphite">{text}</p>
      <div className="mt-5 flex flex-col gap-3">
        <button type="button" className={btnDanger + " !min-h-16 !text-lg"} onClick={onConfirm}>{confirmLabel}</button>
        <button type="button" className={btnOutline} onClick={onClose}>{cancelLabel}</button>
      </div>
    </Sheet>
  );
}

// ------------------------------------------------------------- estados vacío / carga / error
export function EmptyState({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-steel/60 bg-white/60 px-4 py-5 text-center sm:border-2 sm:px-5 sm:py-8">
      <p className="font-display text-base font-extrabold sm:text-xl">{title}</p>
      {text && <p className="mx-auto mt-1.5 max-w-sm text-sm text-graphite sm:mt-2 sm:text-base">{text}</p>}
      {children && <div className="mt-4 flex justify-center sm:mt-5">{children}</div>}
    </div>
  );
}

export function LoadingState({ className = "h-96" }: { className?: string }) {
  return <div className={`${className} animate-pulse rounded-xl bg-mist/70 motion-reduce:animate-none`} role="status" aria-busy="true" aria-label="Cargando…" />;
}

export function ErrorState({ title, text, onRetry }: { title: string; text: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-xl border-2 border-[#b42318] bg-white p-5">
      <p className="font-display text-xl font-extrabold">{title}</p>
      <p className="mt-1 text-base text-graphite">{text}</p>
      {onRetry && <button type="button" onClick={onRetry} className={btnOutline + " mt-4"}>Reintentar</button>}
    </div>
  );
}

/** «Respondida por Diego · 8 oct, 15:20» y «Confirmada por Cristóbal · …». Sin datos (cotizaciones antiguas) no inventa nada. */
export function TrackingLines({ q, className = "" }: { q: Quote; className?: string }) {
  const rows = [
    { label: respondedLabel(q), when: q.respondedAt },
    { label: confirmedLabel(q), when: q.confirmedAt },
  ].filter((r) => r.label);
  if (rows.length === 0) return null;
  return (
    <ul className={`flex flex-col gap-0.5 ${className}`}>
      {rows.map((r) => (
        <li key={r.label} className="text-base font-semibold text-graphite">{r.label}{r.when ? <span className="font-normal"> · {fmtWhen(r.when)}</span> : null}</li>
      ))}
    </ul>
  );
}

export const cleanName = (n: string) => n.replace(/\s*\(demo\)/i, "");
