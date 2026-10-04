import Image from "next/image";
import { Camera } from "@phosphor-icons/react/dist/ssr";
import ActionLink from "./ActionLink";
import PairShowcase from "./PairShowcase";
import Reveal from "./Reveal";

// Solo existen estos dos pares reales verificados (Volkswagen y Chevrolet Aveo).
// Las descripciones dicen únicamente lo que las fotos demuestran. Para sumar más pares:
// subir las fotos a /public/images/gallery/ y agregarlas aquí.
export const pairs = [
  {
    id: "vw",
    title: "Volkswagen",
    work: "Reparación de golpe frontal y pintura",
    before: { src: "/images/gallery/vw-antes.webp", alt: "Antes: Volkswagen blanco con el frente chocado, capó doblado y foco roto", width: 923, height: 688 },
    after: { src: "/images/gallery/vw-despues.webp", alt: "Después: el mismo Volkswagen con el frente reparado y pintado", width: 923, height: 818 },
  },
  {
    id: "aveo",
    title: "Chevrolet Aveo",
    work: "Pintura de la parte trasera",
    before: { src: "/images/gallery/aveo-antes.webp", alt: "Antes: Chevrolet Aveo azul con la pintura del portón trasero desprendida", width: 923, height: 630 },
    after: { src: "/images/gallery/aveo-despues.webp", alt: "Después: Chevrolet Aveo azul con la parte trasera repintada y brillante", width: 923, height: 818 },
  },
];

const revisions = [
  { src: "/images/gallery/revision-suzuki.webp", alt: "Suzuki en la planta de revisión técnica", caption: "Suzuki" },
  { src: "/images/gallery/revision-ranger.webp", alt: "Ford Ranger en la planta de revisión técnica", caption: "Ford Ranger" },
  { src: "/images/gallery/revision-hyundai.webp", alt: "Hyundai en revisión técnica", caption: "Hyundai" },
  { src: "/images/gallery/revision-bmw.webp", alt: "BMW en la planta de revisión técnica", caption: "BMW" },
];

export default function Gallery() {
  return (
    <section id="galeria" aria-labelledby="galeria-t" className="bg-navy-900 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal className="max-w-3xl">
          <h2 id="galeria-t" className="font-display text-[2.15rem] font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.4rem]">Antes y después</h2>
          <p className="mt-4 text-xl text-silver">Trabajos reales de carrocería y pintura. Desliza para ver la diferencia.</p>
        </Reveal>

        <div className="mt-8 sm:mt-12">
          <PairShowcase pairs={pairs} />
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <ActionLink kind="cotizar" service="carroceria-pintura" className="press inline-flex min-h-16 items-center justify-center gap-3 rounded-md bg-gold px-8 text-base font-bold uppercase tracking-wider text-navy-950 hover:bg-gold-light">
            <Camera size={24} weight="bold" aria-hidden="true" /> Cotizar mi carrocería
          </ActionLink>
          <p className="text-lg text-silver">Mándanos fotos de tu auto y lo revisamos.</p>
        </div>

        {/* Revisiones técnicas: franja que se desliza con el dedo en el teléfono y se ve completa en pantallas grandes */}
        <div className="mt-20">
          <Reveal><h3 className="font-display text-2xl font-bold uppercase tracking-wide text-gold-light sm:text-3xl">Revisiones técnicas</h3></Reveal>
          <ul className="snap-strip -mx-5 mt-6 flex scroll-px-5 snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-0" aria-label="Autos en revisión técnica">
            {revisions.map((r) => (
              <li key={r.src} className="w-[78%] shrink-0 snap-start sm:w-[44%] lg:w-auto">
                <figure>
                  <div className="relative aspect-[4/3] overflow-hidden rounded-md border border-gold/30 bg-navy-800">
                    <Image src={r.src} alt={r.alt} fill sizes="(min-width:1024px) 300px, 78vw" loading="lazy" className="object-cover" />
                  </div>
                  <figcaption className="mt-2 text-lg font-semibold">{r.caption}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
