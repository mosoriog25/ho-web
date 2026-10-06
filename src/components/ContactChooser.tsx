"use client";

import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { Phone, WhatsappLogo, X } from "@phosphor-icons/react";
import { contacts, telHref, whatsappUrl, WHATSAPP_INTRO } from "@/config/business";

type Kind = "call" | "whatsapp";
type Ctx = { open: (kind: Kind, message: string, trigger: HTMLElement | null) => void };
const ChooserCtx = createContext<Ctx | null>(null);

/**
 * Un único cuadro "¿A quién quieres llamar / escribir?" para toda la app (antes había uno por botón).
 * Usa <dialog> nativo: atrapa el foco, Escape cierra y, al cerrar, el foco vuelve al botón que lo abrió.
 */
export function ContactChooserProvider({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const [state, setState] = useState<{ kind: Kind; message: string } | null>(null);

  const open = useCallback((kind: Kind, message: string, el: HTMLElement | null) => {
    trigger.current = el;
    setState({ kind, message });
  }, []);

  // El diálogo se abre después de pintar el contenido de esta llamada.
  useEffect(() => {
    const d = ref.current;
    if (state && d && !d.open) d.showModal();
  }, [state]);

  const close = () => ref.current?.close();
  const isCall = state?.kind === "call";
  const value = useMemo(() => ({ open }), [open]);

  return (
    <ChooserCtx.Provider value={value}>
      {children}
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClose={() => {
          setState(null);
          trigger.current?.focus({ preventScroll: true }); // Safari no enfoca los botones al tocarlos: se devuelve a mano
        }}
        onClick={(e) => e.target === ref.current && close()}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] overscroll-contain rounded-[16px] border border-mist bg-white p-0 text-carbon shadow-[0_24px_60px_-20px_rgb(17_19_21/0.35)] backdrop:bg-carbon/60 max-sm:mb-0 max-sm:mt-auto max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none"
      >
        {state && (
          <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <p id={titleId} className="text-xl font-extrabold">
                {isCall ? "¿A quién quieres llamar?" : "¿Con quién quieres hablar?"}
              </p>
              <button type="button" onClick={close} aria-label="Cerrar" className="-mr-2 -mt-2 inline-flex size-12 shrink-0 items-center justify-center rounded-[6px] text-graphite transition-[color,transform] duration-200 ease-ho hover:text-carbon active:scale-[0.97]">
                <X size={24} aria-hidden="true" />
              </button>
            </div>
            <ul className="mt-4 flex flex-col gap-3">
              {contacts.map((c) => (
                <li key={c.id}>
                  <a
                    href={isCall ? telHref(c) : whatsappUrl(c, state.message)}
                    {...(isCall ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                    onClick={close}
                    className="group flex min-h-[4.5rem] items-center gap-4 rounded-[10px] border border-mist bg-warm px-4 py-3 transition-[border-color,transform] duration-200 ease-ho hover:border-carbon active:scale-[0.98]"
                  >
                    {isCall ? <Phone size={28} weight="bold" className="shrink-0 text-orange" aria-hidden="true" /> : <WhatsappLogo size={28} weight="fill" className="shrink-0 text-orange" aria-hidden="true" />}
                    <span>
                      <span className="block text-lg font-bold">{isCall ? c.name : `WhatsApp ${c.name.split(" ")[0]}`}</span>
                      <span className="block text-base text-graphite">{c.phoneDisplay}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </dialog>
    </ChooserCtx.Provider>
  );
}

/** Botón que abre la selección entre Diego y Cristóbal para llamar o escribir por WhatsApp. */
export default function ContactChooser({
  kind,
  className,
  children,
  ariaLabel,
  message = WHATSAPP_INTRO,
}: {
  kind: Kind;
  className: string;
  children: React.ReactNode;
  ariaLabel?: string;
  message?: string;
}) {
  const ctx = useContext(ChooserCtx);
  return (
    <button type="button" className={className} aria-haspopup="dialog" aria-label={ariaLabel} onClick={(e) => ctx?.open(kind, message, e.currentTarget)}>
      {children}
    </button>
  );
}
