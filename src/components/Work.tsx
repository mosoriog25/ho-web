"use client";

import Image from "next/image";
import { useRef } from "react";
import { m } from "motion/react";
import { InstagramLogo } from "@phosphor-icons/react";
import { ImageReveal, Lines, Reveal } from "./home/motion";
import { useScrollDepth } from "./home/depth";
import { container, eyebrow, h2 } from "./home/ui";
import { business } from "@/config/business";
import { pairs, photos, type Photo } from "@/config/work";

/** Plano del "Después": se desplaza unos píxeles distinto al "Antes" al hacer scroll (solo escritorio). La foto sigue siendo la protagonista. */
function Depth({ speed, className, children }: { speed: number; className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { y } = useScrollDepth(ref, speed);
  return <m.div ref={ref} style={{ y }} className={className}>{children}</m.div>;
}

function Pic({ photo, sizes, from = "bottom", className = "" }: { photo: Photo; sizes: string; from?: "bottom" | "left" | "right" | "top"; className?: string }) {
  return (
    <figure className={className}>
      <ImageReveal from={from} className="group overflow-hidden rounded-[16px] bg-mist">
        <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes={sizes} loading="lazy" className="h-auto w-full transition-transform duration-500 ease-ho [@media(hover:hover)]:group-hover:scale-[1.03]" />
      </ImageReveal>
      <figcaption className="mt-2 text-[12px] leading-snug text-graphite/70">{photo.caption}</figcaption>
    </figure>
  );
}

/** ANTES / DESPUÉS: dos fotos enfrentadas (los encuadres no coinciden, así que no hay comparador superpuesto). */
function Pair({ pair, flip }: { pair: (typeof pairs)[number]; flip: boolean }) {
  return (
    <article aria-label={`${pair.title}: antes y después`}>
      <Reveal className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-carbon pt-4">
        <h3 className="text-[1.25rem] font-extrabold leading-tight text-carbon sm:text-[1.5rem]">{pair.title}</h3>
        <p className="text-[13px] text-graphite">{pair.work}</p>
      </Reveal>
      <div className="mt-5 grid grid-cols-12 items-start gap-3 sm:gap-6">
        <div className={`col-span-6 ${flip ? "lg:col-span-5" : "lg:col-span-7"}`}>
          <p className="mb-2 flex items-center gap-2 font-display text-[clamp(1.1rem,2.6vw,1.75rem)] font-extrabold uppercase tracking-[-0.02em] text-graphite/60">Antes</p>
          <ImageReveal from="left" className="group overflow-hidden rounded-[16px] bg-mist">
            <Image src={pair.before.src} alt={pair.before.alt} width={pair.before.width} height={pair.before.height} sizes="(min-width:1024px) 48vw, 48vw" loading="lazy" className="h-auto w-full transition-transform duration-500 ease-ho [@media(hover:hover)]:group-hover:scale-[1.03]" />
          </ImageReveal>
        </div>
        <Depth speed={14} className={`col-span-6 lg:mt-14 ${flip ? "lg:col-span-7" : "lg:col-span-5"}`}>
          <p className="mb-2 flex items-center gap-2 font-display text-[clamp(1.1rem,2.6vw,1.75rem)] font-extrabold uppercase tracking-[-0.02em] text-carbon">
            <span aria-hidden="true" className="size-2 rounded-full bg-orange" /> Después
          </p>
          <ImageReveal from="right" delay={0.1} className="group overflow-hidden rounded-[16px] bg-mist">
            <Image src={pair.after.src} alt={pair.after.alt} width={pair.after.width} height={pair.after.height} sizes="(min-width:1024px) 40vw, 48vw" loading="lazy" className="h-auto w-full transition-transform duration-500 ease-ho [@media(hover:hover)]:group-hover:scale-[1.03]" />
          </ImageReveal>
        </Depth>
      </div>
    </article>
  );
}

const more: Photo[] = [photos.bt50, photos.frontal, photos.motorAzul, photos.mantencion];

/** "Servicios reales. Autos reales.": evidencia fotográfica en una composición asimétrica, sin tarjetas. */
export default function Work() {
  return (
    <section id="trabajos" aria-labelledby="trabajos-t" className="bg-white py-16 sm:py-24">
      <div className={container}>
        <Reveal>
          <p className={`${eyebrow} text-graphite`}><span aria-hidden="true" className="size-1.5 rounded-full bg-orange" /> Trabajos</p>
        </Reveal>
        <h2 id="trabajos-t" className={`${h2} mt-4`}>
          <Lines inView lines={["Servicios reales.", "Autos reales."]} lineClassName={(i) => (i === 1 ? "text-graphite/60" : "")} />
        </h2>
        <Reveal delay={0.05}>
          <p className="mt-5 max-w-[30rem] text-[15px] leading-relaxed text-graphite">Fotografías de trabajos y trámites que H&amp;O ha gestionado para sus clientes.</p>
        </Reveal>

        <div className="mt-12 flex flex-col gap-14 sm:mt-16 sm:gap-20">
          {pairs.map((p, i) => (
            <Pair key={p.id} pair={p} flip={i % 2 === 1} />
          ))}
        </div>

        {/* Más trabajos: columnas desiguales en escritorio; deslizamiento horizontal en móvil */}
        <div className="mt-16 sm:mt-24">
          <Reveal><p className="border-t border-carbon pt-4 text-[1.25rem] font-extrabold text-carbon sm:text-[1.5rem]">Más trabajos</p></Reveal>

          <div className="mt-6 hidden grid-cols-12 items-start gap-6 lg:grid">
            <div className="col-span-7 flex flex-col gap-6">
              <Pic photo={photos.bt50} sizes="52vw" from="left" />
              <div className="grid grid-cols-5 items-start gap-6">
                <Pic photo={photos.motorAzul} sizes="26vw" from="bottom" className="col-span-3" />
                <Pic photo={photos.mantencion} sizes="20vw" from="bottom" className="col-span-2 mt-10" />
              </div>
            </div>
            <Pic photo={photos.frontal} sizes="38vw" from="right" className="col-span-4 col-start-9 mt-16" />
          </div>

          <ul className="snap-strip -mx-5 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8 lg:hidden" aria-label="Más trabajos reales">
            {more.map((p) => (
              <li key={p.src} className="w-[78%] shrink-0 snap-start sm:w-[46%]">
                <figure>
                  <div className="relative aspect-[4/5] overflow-hidden rounded-[16px] bg-mist">
                    <Image src={p.src} alt={p.alt} fill sizes="(min-width:640px) 46vw, 78vw" loading="lazy" className="object-cover" />
                  </div>
                  <figcaption className="mt-2 text-[12px] leading-snug text-graphite/70">{p.caption}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </div>

        <Reveal className="mt-10">
          <a href={business.instagramUrl} target="_blank" rel="noopener noreferrer" className="group inline-flex min-h-11 items-center gap-2 rounded-[6px] text-[15px] font-semibold text-carbon underline decoration-orange decoration-2 underline-offset-[6px] transition-colors duration-200 ease-ho hover:text-graphite">
            <InstagramLogo size={20} weight="regular" aria-hidden="true" /> Más trabajos en {business.instagram}
          </a>
        </Reveal>
      </div>
    </section>
  );
}
