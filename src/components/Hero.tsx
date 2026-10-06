"use client";

import { ArrowRight, Phone, WhatsappLogo } from "@phosphor-icons/react";
import { m } from "motion/react";
import ActionLink from "./ActionLink";
import ContactChooser from "./ContactChooser";
import HeroStage from "./home/HeroStage";
import { EASE, Lines } from "./home/motion";

const primary =
  "group inline-flex min-h-14 items-center justify-between gap-6 rounded-[6px] bg-orange px-6 text-[13px] font-bold uppercase tracking-[0.12em] text-carbon transition-[background-color,transform] duration-200 ease-ho hover:bg-[#ff6236] active:scale-[0.97] sm:justify-center";
const secondary =
  "inline-flex min-h-14 items-center justify-center rounded-[6px] border border-carbon px-6 text-[13px] font-bold uppercase tracking-[0.12em] text-carbon transition-[background-color,color,transform] duration-200 ease-ho hover:bg-carbon hover:text-white active:scale-[0.97]";
const link =
  "inline-flex min-h-11 items-center gap-1.5 rounded-[6px] font-semibold text-carbon underline decoration-orange decoration-2 underline-offset-[6px] transition-colors duration-200 ease-ho hover:text-graphite";

const fadeUp = (delay: number) => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.5, ease: EASE, delay } });

/** Hero. Concepto: UN AUTO. MUCHAS NECESIDADES. UN SOLO CONTACTO. Blanco cálido, carbón y un naranja contenido. */
export default function Hero() {
  return (
    <section id="inicio" className="relative flex min-h-[88svh] flex-col lg:min-h-[92svh]">
      <div className="mx-auto grid w-full max-w-[88rem] flex-1 items-center gap-x-10 gap-y-7 px-5 pb-8 pt-[5.75rem] sm:px-8 lg:grid-cols-[minmax(0,6fr)_minmax(0,5.6fr)] lg:pb-10 lg:pt-[6.5rem]">
        <div className="min-w-0">
          <m.p {...fadeUp(0)} className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.2em] text-graphite">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-orange" /> Servicio automotriz · Santiago
          </m.p>

          <h1 className="stretch-wide mt-5 font-display text-[clamp(2.9rem,13.5vw,4.6rem)] font-extrabold uppercase leading-[0.9] tracking-[-0.035em] text-carbon lg:text-[clamp(3.6rem,6.1vw,6.4rem)]">
            <Lines
              lines={["Tu auto", "en buenas", "manos."]}
              lineClassName={(i) => (i === 2 ? "text-orange" : "")}
              delay={0.05}
            />
          </h1>

          <m.p {...fadeUp(0.35)} className="mt-6 max-w-[30rem] text-[1.0625rem] font-semibold leading-snug text-carbon sm:text-lg">
            Nos encargamos de tu auto. Tú sigues con tu día.
          </m.p>
          <m.p {...fadeUp(0.4)} className="mt-3 hidden max-w-[30rem] text-[15px] leading-relaxed text-graphite lg:block">
            Mecánica, revisión técnica, carrocería, electricidad, vidrios y más. Tú nos cuentas qué necesita tu auto. H&amp;O coordina el resto.
          </m.p>

          <m.div {...fadeUp(0.45)} className="mt-6 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:max-w-[30rem]">
            <ActionLink kind="agendar" className={primary}>
              Agendar hora <ArrowRight size={18} weight="bold" className="transition-transform duration-200 ease-ho group-hover:translate-x-0.5" aria-hidden="true" />
            </ActionLink>
            <ActionLink kind="cotizar" className={secondary}>Cotizar servicio</ActionLink>
          </m.div>

          <m.div {...fadeUp(0.5)} className="mt-4 hidden flex-wrap items-center gap-x-5 text-sm text-graphite lg:flex">
            <span>¿Prefieres hablar?</span>
            <ContactChooser kind="call" className={link}><Phone size={16} weight="bold" aria-hidden="true" /> Llamar</ContactChooser>
            <ContactChooser kind="whatsapp" className={link}><WhatsappLogo size={16} weight="fill" aria-hidden="true" /> WhatsApp</ContactChooser>
          </m.div>
        </div>

        <div className="min-w-0 lg:pr-3">
          <HeroStage />
          <div className="mt-6 lg:hidden">
            <p className="text-[15px] leading-relaxed text-graphite">Mecánica, revisión técnica, carrocería, electricidad, vidrios y más. Tú nos cuentas qué necesita tu auto. H&amp;O coordina el resto.</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 text-sm text-graphite">
              <span>¿Prefieres hablar?</span>
              <ContactChooser kind="call" className={link}><Phone size={16} weight="bold" aria-hidden="true" /> Llamar</ContactChooser>
              <ContactChooser kind="whatsapp" className={link}><WhatsappLogo size={16} weight="fill" aria-hidden="true" /> WhatsApp</ContactChooser>
            </div>
          </div>
        </div>
      </div>

      {/* El concepto, en una línea */}
      <div className="border-t border-mist">
        <p className="mx-auto flex w-full max-w-[88rem] flex-wrap items-center gap-x-3 gap-y-1 px-5 py-4 text-[11px] font-bold uppercase tracking-[0.18em] text-graphite sm:px-8 sm:tracking-[0.22em]">
          <span>Un auto</span><span aria-hidden="true" className="size-1 rounded-full bg-orange" />
          <span>Muchas necesidades</span><span aria-hidden="true" className="size-1 rounded-full bg-orange" />
          <span className="text-carbon">Un solo contacto: H&amp;O</span>
        </p>
      </div>
    </section>
  );
}
