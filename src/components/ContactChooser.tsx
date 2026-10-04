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
        className="m-auto w-[min(26rem,calc(100vw-2rem))] overscroll-contain rounded-md border border-gold/40 bg-navy-900 p-0 text-ivory shadow-2xl shadow-black/60 backdrop:bg-navy-950/80 backdrop:backdrop-blur-sm max-sm:mb-0 max-sm:mt-auto max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none"
      >
        {state && (
          <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <p id={titleId} className="font-display text-xl font-bold">
                {isCall ? "¿A quién quieres llamar?" : "¿Con quién quieres hablar?"}
              </p>
              <button type="button" onClick={close} aria-label="Cerrar" className="press -mr-2 -mt-2 inline-flex size-12 shrink-0 items-center justify-center rounded-md text-silver hover:text-gold-light">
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
                    className="press flex min-h-[4.5rem] items-center gap-4 rounded-md border border-gold/40 bg-navy-950 px-4 py-3 hover:border-gold hover:bg-navy-800"
                  >
                    {isCall ? <Phone size={30} weight="light" className="shrink-0 text-gold" aria-hidden="true" /> : <WhatsappLogo size={30} weight="light" className="shrink-0 text-gold" aria-hidden="true" />}
                    <span>
                      <span className="block text-lg font-bold">{isCall ? c.name : `WhatsApp ${c.name.split(" ")[0]}`}</span>
                      <span className="block text-base text-silver">{c.phoneDisplay}</span>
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
