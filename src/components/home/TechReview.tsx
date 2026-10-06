"use client";

import Image from "next/image";
import { useRef } from "react";
import { m } from "motion/react";
import { ArrowRight } from "@phosphor-icons/react";
import ActionLink from "../ActionLink";
import { ImageReveal, Lines, Reveal } from "./motion";
import { useScrollDepth } from "./depth";
import { btnPrimary, container, eyebrow, h2 } from "./ui";
import { photos, type Photo } from "@/config/work";

const steps = [
  { t: "Gestión", d: "Nos encargamos del trámite." },
  { t: "Traslado", d: "Llevamos tu auto a la planta." },
  { t: "Entrega", d: "Te devolvemos tu auto." },
];

/**
 * Foto de la composición. Cada plano se mueve a su propia velocidad al hacer scroll (speed, en píxeles: más cerca = más movimiento)
 * y se asienta con un acercamiento mínimo (zoom) al entrar. En pantallas chicas solo queda el acercamiento.
 */
function Shot({ photo, className, sizes, from, speed, zoom = 0.08 }: { photo: Photo; className: string; sizes: string; from: "bottom" | "left" | "right" | "top"; speed: number; zoom?: number }) {
  const ref = useRef<HTMLElement>(null);
  const { y, scale } = useScrollDepth(ref, speed, zoom);
  return (
    <m.figure ref={ref} className={className} style={{ y }}>
      <ImageReveal from={from} className="relative aspect-[inherit] size-full overflow-hidden rounded-[16px] bg-graphite ring-1 ring-white/10">
        <m.div className="absolute inset-0" style={{ scale }}>
          <Image src={photo.src} alt={photo.alt} fill sizes={sizes} loading="lazy" className="object-cover" />
        </m.div>
      </ImageReveal>
    </m.figure>
  );
}

/** Momento propio de la revisión técnica: carbón, composición de fotos reales (POV dentro del auto y autos en planta). */
export default function TechReview() {
  return (
    <section id="revision-tecnica" aria-labelledby="revision-t" className="ho-dark bg-carbon py-16 text-white sm:py-24">
      <div className={`${container} grid items-center gap-12 lg:grid-cols-[5fr_6fr] lg:gap-16`}>
        <div>
          <Reveal>
            <p className={`${eyebrow} text-steel`}><span aria-hidden="true" className="size-1.5 rounded-full bg-orange" /> Revisión técnica</p>
          </Reveal>
          <h2 id="revision-t" className={`${h2} mt-5 text-[clamp(2.1rem,5.6vw,4.2rem)]`}>
            <Lines inView lines={["Nosotros", "hacemos la fila."]} />
            <span className="mt-3 block text-steel">
              <Lines inView delay={0.15} lines={["Tú sigues", "con tu día."]} />
            </span>
          </h2>

          <Reveal delay={0.1}>
            <ol className="relative mt-9 grid max-w-[30rem] grid-cols-3 gap-4 border-t border-white/15 pt-5">
              {steps.map((s, i) => (
                <li key={s.t}>
                  <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-white">
                    <span aria-hidden="true" className="font-display text-orange">{String(i + 1).padStart(2, "0")}</span> {s.t}
                  </span>
                  <span className="mt-1.5 block text-[13px] leading-snug text-steel">{s.d}</span>
                </li>
              ))}
            </ol>
            <ActionLink kind="agendar" service="revision-tecnica" className={`${btnPrimary} mt-9`}>
              Pedir hora de revisión <ArrowRight size={18} weight="bold" className="transition-transform duration-200 ease-ho group-hover:translate-x-0.5" aria-hidden="true" />
            </ActionLink>
          </Reveal>
        </div>

        {/* composición: POV grande + dos autos en la planta, superpuestos */}
        <div className="relative mx-auto w-full max-w-[34rem] pb-[8%] lg:max-w-none lg:pb-0">
          <div className="grid grid-cols-12 gap-3 lg:block lg:aspect-[6/5]">
            <Shot photo={photos.pov} from="left" speed={10} sizes="(min-width:1024px) 28vw, 60vw" className="col-span-7 aspect-[4/5] lg:absolute lg:left-[6%] lg:top-0 lg:w-[48%]" />
            <div className="col-span-5 flex flex-col gap-3 lg:contents">
              <Shot photo={photos.suzuki} from="right" speed={22} sizes="(min-width:1024px) 22vw, 40vw" className="aspect-[4/3] lg:absolute lg:right-0 lg:top-[7%] lg:w-[40%]" />
              <Shot photo={photos.bmw} from="bottom" speed={40} zoom={0.05} sizes="(min-width:1024px) 24vw, 40vw" className="aspect-[4/3] lg:absolute lg:bottom-0 lg:right-[10%] lg:z-10 lg:w-[42%] lg:rounded-[16px] lg:border-[6px] lg:border-carbon lg:shadow-[0_40px_50px_-28px_rgb(0_0_0/0.9)]" />
            </div>
          </div>
          <p className="mt-4 text-[12px] text-steel lg:absolute lg:-bottom-1 lg:left-[6%] lg:mt-0 lg:translate-y-full">Fotos reales: vista desde el auto y autos en la planta de revisión.</p>
        </div>
      </div>
    </section>
  );
}
