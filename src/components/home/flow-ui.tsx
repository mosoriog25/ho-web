import type { ReactNode } from "react";
import { btnOutline, btnPrimary } from "./ui";

/**
 * Piezas compartidas de las pantallas transaccionales públicas (/agendar, /cotizar, 404, error).
 * Heredan el sistema de la Home (home/ui.ts): carbón, naranja solo como acento. Admin NO usa este archivo.
 */

export const inputClass =
  "mt-2 block min-h-14 w-full rounded-[8px] border border-carbon/25 bg-white px-4 text-lg text-carbon placeholder:text-steel transition-[border-color] duration-200 ease-ho hover:border-carbon/50 focus:border-carbon aria-[invalid=true]:border-[#b3261e]";

/** Titular de cada paso: mismo estilo ancho y en mayúsculas que los titulares de la Home. */
export const stepTitle =
  "rise stretch-wide mt-5 font-display text-[clamp(1.6rem,6.4vw,2.6rem)] font-extrabold uppercase leading-[1] tracking-[-0.03em] text-carbon outline-none";

/** Botón principal de pantalla transaccional: el de la Home, a ancho completo y más alto para tocar. */
export const primaryBtn = `${btnPrimary} press !min-h-16 w-full disabled:cursor-not-allowed disabled:opacity-50`;
/** Botón secundario (contorno carbón). */
export const outlineBtn = `${btnOutline} press`;
export const ghostBtn =
  "press inline-flex min-h-14 items-center justify-center gap-2 rounded-[6px] px-4 text-base font-semibold text-graphite transition-colors duration-200 ease-ho hover:text-carbon";
/** Enlace de texto con subrayado naranja (igual que "Más trabajos en Instagram" de la Home). */
export const textLink = "inline-flex min-h-12 items-center text-lg font-semibold text-carbon underline decoration-orange decoration-2 underline-offset-[6px] transition-colors duration-200 ease-ho hover:text-graphite";
/** Mensaje de error de formulario. */
export const alertBox = "rounded-[10px] border border-[#b3261e]/40 bg-[#b3261e]/5 p-4 text-base font-semibold text-[#b3261e]";

export function Field({ id, label, optional, hint, error, children }: { id: string; label: string; optional?: boolean; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="text-base font-semibold text-carbon">
        {label} {optional && <span className="font-normal text-graphite">(opcional)</span>}
      </label>
      {hint && <p id={`${id}-hint`} className="mt-1 text-base text-graphite">{hint}</p>}
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-base font-semibold text-[#b3261e]">
          {error}
        </p>
      )}
    </div>
  );
}

export function Progress({ step, total }: { step: number; total: number }) {
  return (
    <div role="group" aria-label={`Paso ${step} de ${total}`}>
      <p className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.2em] text-graphite">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-orange" /> Paso {step} de {total}
      </p>
      <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${total}, 1fr)` }} aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-[3px] rounded-full transition-colors duration-300 ease-ho ${i < step ? "bg-orange" : "bg-carbon/15"}`} />
        ))}
      </div>
    </div>
  );
}

export function StickyActions({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-5 mt-8 border-t border-mist bg-warm/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 backdrop-blur-md sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:backdrop-blur-none">
      {children}
    </div>
  );
}
