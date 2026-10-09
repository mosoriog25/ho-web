"use client";

import Image from "next/image";
import { useState } from "react";
import { m, useMotionValue, useSpring } from "motion/react";
import { useFinePointer } from "./home/depth";
import { ArrowRight } from "@phosphor-icons/react";
import ActionLink from "./ActionLink";
import ContactChooser from "./ContactChooser";
import { Reveal } from "./home/motion";
import { container, eyebrow, h2 } from "./home/ui";
import { business } from "@/config/business";
import { photos, type Photo } from "@/config/work";
import type { ServiceId } from "@/config/services";

type Action = { kind: "agendar" | "cotizar"; service: ServiceId } | { kind: "contacto" };
type Item = { id: string; n: string; title: string; text: string; cta: string; photo: Photo; pos: string; action: Action };

// Los cinco servicios que H&O muestra con trabajos reales. Cada uno lleva solo al paso que hoy existe en la web:
// pedir hora, cotizar con fotos o hablar directo (electricidad y vidrios aún no tienen flujo propio).
const items: Item[] = [
  { id: "mecanica", n: "01", title: "Mecánica y mantenimiento", text: "Aceite, frenos, suspensión, alineación y reparaciones.", cta: "Pedir hora", photo: photos.tahoeMotor, pos: "50% 45%", action: { kind: "agendar", service: "mantencion" } },
  { id: "revision", n: "02", title: "Revisión técnica", text: "Nos encargamos del trámite y del traslado a la planta.", cta: "Pedir hora", photo: photos.bmw, pos: "50% 50%", action: { kind: "agendar", service: "revision-tecnica" } },
  { id: "carroceria", n: "03", title: "Carrocería y pintura", text: "Reparamos golpes y devolvemos el color.", cta: "Cotizar con fotos", photo: photos.tahoe, pos: "50% 55%", action: { kind: "cotizar", service: "carroceria-pintura" } },
  { id: "electricidad", n: "04", title: "Electricidad automotriz", text: "Focos, luces e instalaciones eléctricas.", cta: "Hablar con H&O", photo: photos.honda, pos: "50% 40%", action: { kind: "contacto" } },
  { id: "vidrios", n: "05", title: "Vidrios", text: "Parabrisas, ventanas y espejos.", cta: "Hablar con H&O", photo: photos.vidrios, pos: "55% 50%", action: { kind: "contacto" } },
];

function Wrap({ item, className, children }: { item: Item; className: string; children: React.ReactNode }) {
  const a = item.action;
  if (a.kind === "contacto") return <ContactChooser kind="whatsapp" className={className}>{children}</ContactChooser>;
  return <ActionLink kind={a.kind} service={a.service} className={className}>{children}</ActionLink>;
}

const arrow = "grid size-10 shrink-0 place-items-center rounded-full bg-white text-carbon transition-[background-color,color,transform] duration-200 ease-ho";


/**
 * Panel de escritorio. El panel activo se adelanta (sube un poco y gana sombra), los demás retroceden (más pequeños y más oscuros).
 * La foto tiene ancho fijo y el panel la recorta como una cortina: al expandirse no se recalcula el encuadre. Con el cursor la foto se mueve unos píxeles.
 */
function Panel({ s, on, anyOn, onActivate }: { s: Item; on: boolean; anyOn: boolean; onActivate: () => void }) {
  const fine = useFinePointer();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 90, damping: 18, mass: 0.6 });
  const y = useSpring(my, { stiffness: 90, damping: 18, mass: 0.6 });
  const move = (e: React.PointerEvent<HTMLLIElement>) => {
    if (!fine || !on || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(-((e.clientX - r.left) / r.width - 0.5) * 18);
    my.set(-((e.clientY - r.top) / r.height - 0.5) * 12);
  };
  const reset = () => { mx.set(0); my.set(0); };
  return (
    <li
      onMouseEnter={onActivate}
      onFocusCapture={onActivate}
      onPointerMove={move}
      onPointerLeave={reset}
      className={`min-w-0 rounded-[16px] transition-[flex-grow,translate,scale,box-shadow] duration-300 ease-ho ${on ? "-translate-y-1.5 shadow-[0_30px_40px_-26px_rgb(17_19_21/0.6)]" : anyOn ? "scale-[0.975]" : ""}`}
      style={{ flex: `${on ? 3.3 : 1} 1 0%` }}
    >
      <Wrap item={s} className="group relative block h-full w-full overflow-hidden rounded-[16px] bg-mist text-left">
        <m.span className="absolute -inset-y-3 left-1/2 block w-[38rem] -translate-x-1/2" style={{ x, y }}>
          <Image
            src={s.photo.src}
            alt={s.photo.alt}
            fill
            sizes="38rem"
            loading="lazy"
            style={{ objectPosition: s.pos }}
            className={`object-cover grayscale transition-[scale] duration-700 ease-ho ${on ? "scale-100" : "scale-[1.08]"}`}
          />
        </m.span>
        {/* los paneles inactivos retroceden: se oscurecen un poco */}
        <span aria-hidden="true" className={`absolute inset-0 bg-carbon/35 transition-opacity duration-300 ease-ho ${on ? "opacity-0" : "opacity-100"}`} />
        <span className="absolute right-3 top-3">
          <span aria-hidden="true" className={`${arrow} ${on ? "!bg-orange" : ""}`}>
            <ArrowRight size={18} weight="bold" className={`transition-transform duration-200 ease-ho ${on ? "-rotate-45" : ""}`} />
          </span>
        </span>
        {/* placa de texto: siempre el nombre; la frase y la acción aparecen en el panel activo, en orden */}
        <span className="absolute inset-x-3 bottom-3 block rounded-[10px] bg-white p-4">
          <span className="flex items-baseline gap-2">
            <span className="font-display text-[1.2rem] font-bold leading-none text-orange">{s.n}</span>
            <span className={`font-bold leading-tight text-carbon [overflow-wrap:anywhere] ${on ? "text-[1.05rem]" : "text-[0.95rem]"}`}>{s.title}</span>
          </span>
          <span className={`grid transition-[grid-template-rows,opacity] duration-300 ease-ho ${on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
            <span className="overflow-hidden">
              <span className={`mt-2 block text-[13.5px] leading-snug text-graphite transition-[opacity,translate] duration-300 delay-75 ease-ho ${on ? "translate-y-0 opacity-100" : "translate-y-1.5 opacity-0"}`}>{s.text}</span>
              <span className={`mt-3 flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.12em] text-carbon transition-[opacity,translate] duration-300 delay-150 ease-ho ${on ? "translate-y-0 opacity-100" : "translate-y-1.5 opacity-0"}`}>
                {s.cta} <ArrowRight size={14} weight="bold" aria-hidden="true" className="text-orange transition-transform duration-200 ease-ho group-hover:translate-x-1" />
              </span>
            </span>
          </span>
        </span>
        {/* borde naranja parcial en el panel activo */}
        <span aria-hidden="true" className={`absolute inset-x-0 bottom-0 h-[3px] origin-left bg-orange transition-transform duration-300 ease-ho ${on ? "scale-x-100" : "scale-x-0"}`} />
      </Wrap>
    </li>
  );
}

/**
 * Servicios en una sola pantalla. Escritorio: cinco paneles que se expanden al interactuar (foto real + frase + acción).
 * Móvil: tarjetas con deslizamiento horizontal.
 */
export default function Services() {
  const [active, setActive] = useState(0);

  return (
    <section id="servicios" aria-labelledby="servicios-t" className="bg-white py-16 sm:py-24">
      <div className={container}>
        <Reveal className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <p className={`${eyebrow} text-graphite`}><span aria-hidden="true" className="size-1.5 rounded-full bg-orange" /> Servicios</p>
            <h2 id="servicios-t" className={`${h2} mt-4`}>Todo lo que tu auto necesita.</h2>
          </div>
          <p className="max-w-[22rem] text-[15px] leading-relaxed text-graphite">{business.serviceArea}. Tú nos cuentas; nosotros coordinamos el servicio que corresponde.</p>
        </Reveal>

        {/* Escritorio: paneles expandibles */}
        <Reveal delay={0.05} className="mt-10 hidden lg:block">
          <ul className="flex h-[33rem] gap-3 py-2" aria-label="Servicios">
            {items.map((s, i) => (
              <Panel key={s.id} s={s} on={i === active} anyOn={active !== null} onActivate={() => setActive(i)} />
            ))}
          </ul>
        </Reveal>

        {/* Móvil y tablet: deslizamiento horizontal con snap */}
        <ul className="snap-strip -mx-5 mt-8 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8 lg:hidden" aria-label="Servicios">
          {items.map((s) => (
            <li key={s.id} className="w-[78%] shrink-0 snap-start sm:w-[46%]">
              <Wrap item={s} className="group block w-full rounded-[16px] border border-mist bg-white text-left transition-[border-color,transform] duration-200 ease-ho active:scale-[0.98]">
                <span className="relative block aspect-[4/5] overflow-hidden rounded-t-[15px] bg-mist">
                  <Image src={s.photo.src} alt={s.photo.alt} fill sizes="(min-width:640px) 46vw, 78vw" loading="lazy" style={{ objectPosition: s.pos }} className="object-cover grayscale transition-transform duration-300 ease-ho group-active:scale-[1.04]" />
                </span>
                <span className="flex items-start justify-between gap-3 p-4">
                  <span className="block">
                    <span className="flex items-baseline gap-2">
                      <span className="font-display text-[1.2rem] font-bold leading-none text-orange">{s.n}</span>
                      <span className="text-[1.0625rem] font-bold leading-tight text-carbon">{s.title}</span>
                    </span>
                    <span className="mt-1.5 block text-[13.5px] leading-snug text-graphite">{s.text}</span>
                  </span>
                  <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full border border-mist text-carbon">
                    <ArrowRight size={16} weight="bold" />
                  </span>
                </span>
              </Wrap>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-graphite/70">También coordinamos lavado de autos y consignación para vender tu auto.</p>
      </div>
    </section>
  );
}
