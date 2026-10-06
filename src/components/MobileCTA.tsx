"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Phone, WhatsappLogo } from "@phosphor-icons/react";
import ActionLink from "./ActionLink";
import ContactChooser from "./ContactChooser";
import { bookingEnabled } from "@/config/booking";

const icon =
  "flex size-14 shrink-0 items-center justify-center rounded-[10px] border border-mist bg-white text-carbon transition-transform duration-200 ease-ho active:scale-[0.97]";

/**
 * Barra fija inferior del teléfono: Agendar (principal), Llamar y WhatsApp.
 * Se oculta mientras el hero o el cierre de contacto están a la vista (ahí ya están las mismas acciones) y respeta la zona segura del iPhone.
 */
export default function MobileCTA() {
  const [seen, setSeen] = useState({ inicio: true, contacto: false });

  useEffect(() => {
    const targets = ["inicio", "contacto"].map((id) => document.getElementById(id));
    if (!bookingEnabled || targets.some((t) => !t) || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => setSeen((p) => ({ ...p, [e.target.id]: e.intersectionRatio > 0.35 }))),
      { threshold: [0, 0.35, 1] },
    );
    targets.forEach((t) => io.observe(t!));
    return () => io.disconnect();
  }, []);

  const hidden = bookingEnabled && (seen.inicio || seen.contacto);
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-mist bg-warm/95 transition-transform duration-300 ease-ho md:hidden ${hidden ? "translate-y-full" : "translate-y-0"}`}
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
    >
      <div className="flex gap-2.5 p-3">
        {bookingEnabled ? (
          <ActionLink kind="agendar" className="group flex min-h-14 flex-1 items-center justify-between gap-3 rounded-[6px] bg-orange px-5 text-[13px] font-bold uppercase tracking-[0.12em] text-carbon transition-transform duration-200 ease-ho active:scale-[0.97]">
            Agendar hora <ArrowRight size={18} weight="bold" aria-hidden="true" />
          </ActionLink>
        ) : (
          <ContactChooser kind="whatsapp" className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-[6px] bg-orange px-5 text-[13px] font-bold uppercase tracking-[0.12em] text-carbon active:scale-[0.97]">
            <WhatsappLogo size={22} weight="fill" aria-hidden="true" /> WhatsApp
          </ContactChooser>
        )}
        <ContactChooser kind="call" ariaLabel="Llamar a H&O" className={icon}><Phone size={22} weight="bold" aria-hidden="true" /></ContactChooser>
        {bookingEnabled && <ContactChooser kind="whatsapp" ariaLabel="Escribir por WhatsApp" className={icon}><WhatsappLogo size={24} weight="fill" aria-hidden="true" /></ContactChooser>}
      </div>
    </div>
  );
}
