"use client";

import { useEffect, useState } from "react";
import { CalendarCheck, Camera, List, Phone, WhatsappLogo, X } from "@phosphor-icons/react";
import Logo from "./Logo";
import ActionLink from "./ActionLink";
import ContactChooser from "./ContactChooser";
import { bookingEnabled } from "@/config/booking";
import { navLinks } from "@/config/business";

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Sentinel observado con IntersectionObserver: sin listeners de scroll.
    const sentinel = document.getElementById("top-sentinel");
    if (!sentinel || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setScrolled(!e.isIntersecting));
    io.observe(sentinel);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <div id="top-sentinel" className="absolute left-0 top-0 h-16 w-px" aria-hidden="true" />
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-300 ${
          scrolled || open ? "border-b border-gold/20 bg-navy-950/90 backdrop-blur-md" : "border-b border-transparent bg-transparent"
        }`}
      >
        <div className="mx-auto flex h-[4.25rem] max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <a href="#inicio" aria-label="H&O Servicio Automotriz, ir al inicio" onClick={() => setOpen(false)} className="shrink-0">
            <Logo className="h-12 w-auto" />
          </a>

          <nav aria-label="Principal" className="hidden items-center gap-10 lg:flex">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} className="nav-link text-base font-medium text-ivory/90 hover:text-gold-light">
                {l.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            {bookingEnabled ? (
              <>
                <ContactChooser kind="call" ariaLabel="Llamar a H&O" className="press hidden size-12 items-center justify-center rounded-md border border-gold/60 text-gold-light hover:bg-gold hover:text-navy-950 lg:inline-flex">
                  <Phone size={22} weight="bold" aria-hidden="true" />
                </ContactChooser>
                <ActionLink kind="agendar" className="press hidden min-h-12 items-center gap-2.5 rounded-md bg-gold px-6 text-[0.95rem] font-bold text-navy-950 hover:bg-gold-light lg:inline-flex">
                  <CalendarCheck size={20} weight="bold" aria-hidden="true" /> Agendar servicio
                </ActionLink>
              </>
            ) : (
              <ContactChooser kind="call" className="press hidden min-h-12 items-center gap-2.5 rounded-md bg-gold px-6 text-[0.95rem] font-bold text-navy-950 hover:bg-gold-light lg:inline-flex">
                <Phone size={20} weight="fill" aria-hidden="true" /> Contáctanos
              </ContactChooser>
            )}
            <ContactChooser
              kind="call"
              ariaLabel="Llamar a H&O"
              className="press inline-flex size-12 items-center justify-center rounded-md bg-gold text-navy-950 lg:hidden"
            >
              <Phone size={24} weight="fill" aria-hidden="true" />
            </ContactChooser>
            <button
              type="button"
              className="press inline-flex size-12 items-center justify-center rounded-md border border-gold/50 text-gold-light lg:hidden"
              aria-label={open ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={open}
              aria-controls="menu-movil"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X size={26} /> : <List size={26} />}
            </button>
          </div>
        </div>

        {open && (
          <nav id="menu-movil" aria-label="Menú móvil" className="h-[calc(100dvh-4.25rem)] overflow-y-auto bg-navy-950 px-5 pb-10 pt-3 lg:hidden">
            <ul>
              {navLinks.map((l) => (
                <li key={l.href} className="border-b border-gold/15">
                  <a href={l.href} onClick={() => setOpen(false)} className="flex min-h-[4.25rem] items-center font-display text-2xl font-bold">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
            {bookingEnabled ? (
              <div className="mt-6 flex flex-col gap-3">
                <ActionLink kind="agendar" className="press flex min-h-16 w-full items-center justify-center gap-3 rounded-md bg-gold text-lg font-bold text-navy-950">
                  <CalendarCheck size={24} weight="bold" aria-hidden="true" /> Agendar servicio
                </ActionLink>
                <ActionLink kind="cotizar" className="press flex min-h-16 w-full items-center justify-center gap-3 rounded-md border-2 border-gold/80 text-lg font-bold">
                  <Camera size={24} weight="bold" aria-hidden="true" /> Cotizar
                </ActionLink>
                <div className="grid grid-cols-2 gap-3">
                  <ContactChooser kind="call" className="press flex min-h-14 items-center justify-center gap-2 rounded-md text-base font-semibold text-ivory underline decoration-gold/60 underline-offset-4"><Phone size={22} weight="bold" className="text-gold" aria-hidden="true" /> Llamar</ContactChooser>
                  <ContactChooser kind="whatsapp" className="press flex min-h-14 items-center justify-center gap-2 rounded-md text-base font-semibold text-ivory underline decoration-gold/60 underline-offset-4"><WhatsappLogo size={22} weight="fill" className="text-gold" aria-hidden="true" /> WhatsApp</ContactChooser>
                </div>
              </div>
            ) : (
              <ContactChooser kind="call" className="press mt-8 flex min-h-16 w-full items-center justify-center gap-3 rounded-md bg-gold text-lg font-bold text-navy-950">
                <Phone size={24} weight="fill" aria-hidden="true" /> Contáctanos
              </ContactChooser>
            )}
          </nav>
        )}
      </header>
    </>
  );
}
