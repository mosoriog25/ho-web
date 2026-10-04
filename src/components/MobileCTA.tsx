"use client";

import { useEffect, useState } from "react";
import { CalendarCheck, Phone, WhatsappLogo } from "@phosphor-icons/react";
import ActionLink from "./ActionLink";
import ContactChooser from "./ContactChooser";
import { bookingEnabled } from "@/config/booking";

/**
 * Barra fija inferior del teléfono. Con las reservas encendidas: Agendar (principal), Llamar y WhatsApp.
 * Se oculta mientras el Hero o el cierre de contacto están a la vista (ahí ya están las mismas acciones) y respeta la zona segura del iPhone.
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

  // En el Hero y en el cierre de contacto ya están las mismas acciones en pantalla.
  const hidden = bookingEnabled && (seen.inicio || seen.contacto);
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-gold/30 bg-navy-950/95 backdrop-blur-md transition-transform duration-300 md:hidden ${hidden ? "translate-y-full" : "translate-y-0"}`}
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
    >
      {bookingEnabled ? (
        <div className="grid grid-cols-[1.25fr_1fr_1.2fr] gap-2 p-3">
          <ActionLink kind="agendar" className="press flex min-h-14 items-center justify-center gap-2 rounded-md bg-gold text-[0.95rem] font-bold uppercase tracking-wide text-navy-950">
            <CalendarCheck size={22} weight="bold" aria-hidden="true" /> Agendar
          </ActionLink>
          <ContactChooser kind="call" className="press flex min-h-14 items-center justify-center gap-1.5 rounded-md border-2 border-gold text-[0.95rem] font-bold text-ivory">
            <Phone size={22} weight="bold" className="text-gold-light" aria-hidden="true" /> Llamar
          </ContactChooser>
          <ContactChooser kind="whatsapp" ariaLabel="Escribir por WhatsApp" className="press flex min-h-14 items-center justify-center gap-1.5 rounded-md border-2 border-gold text-[0.95rem] font-bold text-ivory">
            <WhatsappLogo size={24} weight="fill" className="text-gold-light" aria-hidden="true" /> <span className="max-[359px]:sr-only">WhatsApp</span>
          </ContactChooser>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 p-3">
          <ContactChooser kind="whatsapp" className="press flex min-h-14 items-center justify-center gap-2 rounded-md bg-gold text-base font-bold uppercase tracking-wide text-navy-950">
            <WhatsappLogo size={26} weight="fill" aria-hidden="true" /> WhatsApp
          </ContactChooser>
          <ContactChooser kind="call" className="press flex min-h-14 items-center justify-center gap-2 rounded-md border-2 border-gold text-base font-bold uppercase tracking-wide text-ivory">
            <Phone size={24} weight="bold" className="text-gold-light" aria-hidden="true" /> Llamar
          </ContactChooser>
        </div>
      )}
    </div>
  );
}
