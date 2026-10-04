"use client";

import { useId, useRef } from "react";
import { Phone, WhatsappLogo, X } from "@phosphor-icons/react";
import { contacts, telHref, whatsappUrl, WHATSAPP_INTRO } from "@/config/business";

// Botón que abre una selección simple entre los dos contactos de H&O.
// Usa <dialog> nativo: cierra con Escape, atrapa el foco y funciona con teclado.
export default function ContactChooser({
  kind,
  className,
  children,
  ariaLabel,
  message = WHATSAPP_INTRO,
}: {
  kind: "call" | "whatsapp";
  className: string;
  children: React.ReactNode;
  ariaLabel?: string;
  message?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const close = () => ref.current?.close();
  const isCall = kind === "call";

  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" aria-label={ariaLabel} onClick={() => ref.current?.showModal()}>
        {children}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClick={(e) => e.target === ref.current && close()}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] overscroll-contain rounded-md border border-gold/40 bg-navy-900 p-0 text-ivory shadow-2xl shadow-black/60 backdrop:bg-navy-950/80 backdrop:backdrop-blur-sm max-sm:mb-0 max-sm:mt-auto max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none"
      >
        <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <p id={titleId} className="font-display text-xl font-bold">
              {isCall ? "¿A quién quieres llamar?" : "¿Con quién quieres hablar?"}
            </p>
            <button type="button" onClick={close} aria-label="Cerrar" className="press -mr-2 -mt-2 inline-flex size-12 shrink-0 items-center justify-center rounded-md text-silver hover:text-gold-light">
              <X size={24} />
            </button>
          </div>
          <ul className="mt-4 flex flex-col gap-3">
            {contacts.map((c) => (
              <li key={c.id}>
                <a
                  href={isCall ? telHref(c) : whatsappUrl(c, message)}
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
      </dialog>
    </>
  );
}
