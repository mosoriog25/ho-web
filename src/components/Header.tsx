"use client";

import { useEffect, useState } from "react";
import { ArrowRight, List, Phone, WhatsappLogo, X } from "@phosphor-icons/react";
import BrandLogo from "./home/BrandLogo";
import ActionLink from "./ActionLink";
import ContactChooser from "./ContactChooser";
import { bookingEnabled, quoteEnabled } from "@/config/booking";
import { navLinks } from "@/config/business";

const SECTION_IDS = ["inicio", "servicios", "como-funciona", "trabajos", "nosotros"];

const primary =
  "group inline-flex min-h-11 items-center justify-center gap-2.5 rounded-[6px] bg-orange px-5 text-[12.5px] font-bold uppercase tracking-[0.12em] text-carbon transition-[background-color,transform] duration-200 ease-ho hover:bg-[#ff6236] active:scale-[0.97]";
const outline =
  "inline-flex min-h-11 items-center justify-center rounded-[6px] border border-carbon/25 px-5 text-[12.5px] font-bold uppercase tracking-[0.12em] text-carbon transition-[border-color,background-color,transform] duration-200 ease-ho hover:border-carbon active:scale-[0.97]";

/** Barra clara y sticky: arriba es transparente sobre el blanco cálido; al hacer scroll se compacta, se vuelve sólida y gana un borde casi invisible. */
export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("inicio");

  useEffect(() => {
    const sentinel = document.getElementById("top-sentinel");
    if (!sentinel || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setScrolled(!e.isIntersecting));
    io.observe(sentinel);
    return () => io.disconnect();
  }, []);

  // Sección activa para el subrayado naranja (observador, sin listeners de scroll).
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const els = SECTION_IDS.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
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

  const solid = scrolled || open;

  return (
    <>
      <div id="top-sentinel" className="absolute left-0 top-0 h-10 w-px" aria-hidden="true" />
      <header className={`fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow] duration-200 ease-ho ${solid ? "bg-warm shadow-[0_1px_0_#e7e7e4]" : "bg-transparent"}`}>
        <div className={`mx-auto flex max-w-[88rem] items-center justify-between gap-4 px-5 transition-[height] duration-200 ease-ho sm:px-8 ${solid ? "h-[3.75rem]" : "h-[4.75rem]"}`}>
          <a href="#inicio" aria-label="H&O Motors, ir al inicio" onClick={() => setOpen(false)} className="shrink-0 rounded-[6px]">
            <BrandLogo priority className={`w-auto transition-[height] duration-200 ease-ho ${solid ? "h-10" : "h-12"}`} />
          </a>

          <nav aria-label="Principal" className="hidden items-center gap-8 lg:flex">
            {navLinks.map((l) => {
              const on = active === l.href.slice(1);
              return (
                <a key={l.href} href={l.href} aria-current={on ? "true" : undefined} className={`group relative py-2 text-[13px] font-semibold transition-colors duration-200 ease-ho ${on ? "text-carbon" : "text-graphite hover:text-carbon"}`}>
                  {l.label}
                  <span aria-hidden="true" className={`absolute inset-x-0 -bottom-0.5 h-[2px] origin-left bg-orange transition-transform duration-200 ease-ho ${on ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"}`} />
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-2.5 lg:flex">
              {quoteEnabled ? (
                <ActionLink kind="cotizar" className={outline}>Cotizar</ActionLink>
              ) : (
                <ContactChooser kind="whatsapp" className={outline}>Cotizar</ContactChooser>
              )}
              {bookingEnabled ? (
                <ActionLink kind="agendar" className={primary}>
                  Agendar hora <ArrowRight size={16} weight="bold" className="transition-transform duration-200 ease-ho group-hover:translate-x-0.5" aria-hidden="true" />
                </ActionLink>
              ) : (
                <ContactChooser kind="call" className={primary}>Contáctanos</ContactChooser>
              )}
            </div>
            <button
              type="button"
              className="inline-flex size-11 items-center justify-center rounded-[6px] border border-carbon/25 text-carbon transition-[transform,border-color] duration-200 ease-ho hover:border-carbon active:scale-[0.97] lg:hidden"
              aria-label={open ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={open}
              aria-controls="menu-movil"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X size={22} weight="bold" /> : <List size={22} weight="bold" />}
            </button>
          </div>
        </div>

        {open && (
          <nav id="menu-movil" aria-label="Menú móvil" className="h-[calc(100svh-3.75rem)] overflow-y-auto bg-warm px-5 pb-10 pt-2 lg:hidden">
            <ul>
              {navLinks.map((l, i) => (
                <li key={l.href} className="border-b border-mist">
                  <a href={l.href} onClick={() => setOpen(false)} className="flex min-h-[4.25rem] items-baseline gap-4 py-4 font-display text-[1.75rem] font-extrabold uppercase leading-none tracking-tight text-carbon">
                    <span className="w-6 font-sans text-xs font-bold text-orange">{String(i + 1).padStart(2, "0")}</span>
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-7 flex flex-col gap-3">
              {bookingEnabled ? (
                <ActionLink kind="agendar" className={`${primary} !min-h-14 !text-[13px]`}>
                  Agendar hora <ArrowRight size={18} weight="bold" aria-hidden="true" />
                </ActionLink>
              ) : (
                <ContactChooser kind="call" className={`${primary} !min-h-14`}>Contáctanos</ContactChooser>
              )}
              {quoteEnabled ? <ActionLink kind="cotizar" className={`${outline} !min-h-14`}>Cotizar servicio</ActionLink> : null}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <ContactChooser kind="call" className="flex min-h-14 items-center justify-center gap-2 rounded-[10px] border border-mist bg-white text-base font-semibold text-carbon active:scale-[0.97]"><Phone size={20} weight="bold" aria-hidden="true" /> Llamar</ContactChooser>
                <ContactChooser kind="whatsapp" className="flex min-h-14 items-center justify-center gap-2 rounded-[10px] border border-mist bg-white text-base font-semibold text-carbon active:scale-[0.97]"><WhatsappLogo size={20} weight="fill" aria-hidden="true" /> WhatsApp</ContactChooser>
              </div>
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
