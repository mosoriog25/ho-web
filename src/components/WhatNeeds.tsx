import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import ActionLink from "./ActionLink";
import ContactChooser from "./ContactChooser";
import { Reveal } from "./home/motion";
import { container, eyebrow, h2 } from "./home/ui";
import { needs, type Need } from "@/config/needs";

const tile =
  "group relative flex h-full min-h-[8.75rem] w-full flex-col justify-between overflow-hidden rounded-[16px] border border-mist bg-white p-4 text-left transition-[border-color,transform] duration-200 ease-ho hover:border-carbon active:scale-[0.98] sm:min-h-[10.5rem] sm:p-5";

function Tile({ n, i }: { n: Need; i: number }) {
  const inner = (
    <>
      {/* línea naranja que entra desde arriba al interactuar */}
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] origin-top scale-y-0 bg-orange transition-transform duration-200 ease-ho group-hover:scale-y-100 group-focus-visible:scale-y-100" />
      <span className="flex items-start justify-between gap-3">
        <span className="font-display text-[1.2rem] font-bold leading-none text-orange">{String(i + 1).padStart(2, "0")}</span>
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-full border border-mist text-carbon transition-[background-color,border-color,color] duration-200 ease-ho group-hover:border-orange group-hover:bg-orange">
          <ArrowRight size={16} weight="bold" className="transition-transform duration-200 ease-ho group-hover:translate-x-0.5" />
        </span>
      </span>
      <span className="mt-6 block">
        <span className="block text-[1.05rem] font-bold leading-tight text-carbon sm:text-[1.3rem]">{n.text}</span>
        <span className="mt-1.5 block text-[12.5px] font-medium text-graphite/70">{n.label}</span>
      </span>
    </>
  );
  if (n.action.kind === "whatsapp") return <ContactChooser kind="whatsapp" className={tile}>{inner}</ContactChooser>;
  return <ActionLink kind={n.action.kind} service={n.action.service} className={tile}>{inner}</ActionLink>;
}

/** "¿Qué necesita tu auto?": la entrada más simple al flujo. Seis opciones grandes, no una tabla. */
export default function WhatNeeds() {
  return (
    <section id="que-necesita" aria-labelledby="que-necesita-t" className="bg-warm py-16 sm:py-24">
      <div className={`${container} grid gap-9 lg:grid-cols-[4fr_8fr] lg:gap-14`}>
        <Reveal className="lg:pt-2">
          <p className={`${eyebrow} text-graphite`}><span aria-hidden="true" className="size-1.5 rounded-full bg-orange" /> Empieza aquí</p>
          <h2 id="que-necesita-t" className={`${h2} mt-4`}>¿Qué necesita tu auto?</h2>
          <p className="mt-5 max-w-[22rem] text-[15px] leading-relaxed text-graphite">Cuéntanos qué le pasa, con tus palabras. No hace falta saber de mecánica: te llevamos al paso que corresponde.</p>
        </Reveal>
        <ul className="grid grid-cols-2 gap-3 max-[359px]:grid-cols-1 lg:grid-cols-3 lg:gap-4">
          {needs.map((n, i) => (
            <li key={n.id}>
              <Reveal delay={i * 0.05} y={10} className="h-full">
                <Tile n={n} i={i} />
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
