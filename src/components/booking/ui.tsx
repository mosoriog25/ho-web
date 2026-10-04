import type { ReactNode } from "react";

export const inputClass =
  "mt-2 block min-h-14 w-full rounded-md border border-gold/40 bg-navy-950 px-4 text-lg text-ivory placeholder:text-silver/80 focus:border-gold aria-[invalid=true]:border-[#ff9b8f]";

export function Field({
  id,
  label,
  optional,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-base font-semibold">
        {label} {optional && <span className="font-normal text-silver">(opcional)</span>}
      </label>
      {hint && <p id={`${id}-hint`} className="mt-1 text-base text-silver">{hint}</p>}
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-base font-semibold text-[#ffb3a8]">
          {error}
        </p>
      )}
    </div>
  );
}

export function Progress({ step, total }: { step: number; total: number }) {
  return (
    <div role="group" aria-label={`Paso ${step} de ${total}`}>
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-gold-light">
        Paso {step} de {total}
      </p>
      <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${total}, 1fr)` }} aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-1 rounded-full transition-colors duration-500 ${i < step ? "bg-gold" : "bg-ivory/15"}`} />
        ))}
      </div>
    </div>
  );
}

export function StickyActions({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-5 mt-8 border-t border-gold/20 bg-navy-950/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 backdrop-blur-md sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:backdrop-blur-none">
      {children}
    </div>
  );
}

export const primaryBtn =
  "press inline-flex min-h-16 w-full items-center justify-center gap-3 rounded-md bg-gold px-6 text-base font-bold uppercase tracking-wider text-navy-950 hover:bg-gold-light disabled:cursor-not-allowed disabled:opacity-50 sm:text-lg";
export const ghostBtn =
  "press inline-flex min-h-14 items-center justify-center gap-2 rounded-md px-4 text-base font-semibold text-silver hover:text-gold-light";
