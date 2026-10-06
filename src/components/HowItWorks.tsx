"use client";

import { useRef, useState } from "react";
import { m, useMotionValueEvent, useScroll } from "motion/react";
import { Lines, Reveal } from "./home/motion";
import { container, eyebrow, h2 } from "./home/ui";

// Cómo funciona hoy la web (ver Faq): la solicitud queda pendiente hasta que H&O la revisa y confirma.
const steps = [
  { title: "Cuéntanos qué necesitas.", text: "Pide una hora o cotiza con fotos desde la web, o escríbenos por WhatsApp." },
  { title: "Coordinamos el servicio.", text: "H&O revisa tu solicitud, te confirma y gestiona lo que haga falta." },
  { title: "Te entregamos tu auto.", text: "Te avisamos por teléfono o WhatsApp para dejar todo claro." },
];

/** Tres pasos unidos por una línea que avanza con el scroll. El último cierra la idea: un solo contacto. */
export default function HowItWorks() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 60%"] });
  const [reached, setReached] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => setReached(v >= 0.98 ? 3 : v >= 0.5 ? 2 : v > 0.03 ? 1 : 0));

  return (
    <section id="como-funciona" aria-labelledby="como-t" className="bg-warm py-16 sm:py-24">
      <div className={container}>
        <Reveal>
          <p className={`${eyebrow} text-graphite`}><span aria-hidden="true" className="size-1.5 rounded-full bg-orange" /> Cómo funciona</p>
        </Reveal>
        <h2 id="como-t" className={`${h2} mt-4 max-w-[48rem]`}>
          <Lines inView lines={["Tú nos cuentas qué", "necesita tu auto."]} />
        </h2>

        <div ref={ref} className="relative mt-12 sm:mt-16">
          {/* línea (móvil: vertical · escritorio: horizontal) */}
          <div aria-hidden="true" className="absolute bottom-3 left-[1.0625rem] top-3 w-px bg-mist md:inset-x-0 md:bottom-auto md:left-0 md:top-[1.0625rem] md:h-px md:w-auto" />
          <m.div aria-hidden="true" style={{ scaleY: scrollYProgress, originY: 0 }} className="absolute bottom-3 left-[1.0625rem] top-3 w-px bg-orange md:hidden" />
          <m.div aria-hidden="true" style={{ scaleX: scrollYProgress, originX: 0 }} className="absolute inset-x-0 top-[1.0625rem] hidden h-px bg-orange md:block" />

          <ol className="relative grid gap-10 md:grid-cols-3 md:gap-8">
            {steps.map((s, i) => {
              const on = reached > i;
              return (
                <li key={s.title} className="relative pl-14 md:pl-0 md:pr-6">
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-0 grid size-[2.125rem] place-items-center rounded-full border font-display text-[13px] font-bold transition-[background-color,border-color,color] duration-300 ease-ho md:relative md:mb-7 ${on ? "border-orange bg-orange text-carbon" : "border-mist bg-white text-graphite"}`}
                  >
                    {i + 1}
                  </span>
                  <h3 className={`text-[1.5rem] font-extrabold leading-tight tracking-tight transition-colors duration-300 ease-ho sm:text-[1.75rem] ${on ? "text-carbon" : "text-graphite/60"}`}>{s.title}</h3>
                  <p className="mt-2.5 max-w-[19rem] text-[15px] leading-relaxed text-graphite">{s.text}</p>
                </li>
              );
            })}
          </ol>
        </div>

        <Reveal delay={0.05} className="mt-12 flex items-center gap-3 border-t border-mist pt-6 text-[11px] font-bold uppercase tracking-[0.2em] text-carbon sm:mt-16">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-orange" /> Un solo contacto: H&amp;O
        </Reveal>
      </div>
    </section>
  );
}
