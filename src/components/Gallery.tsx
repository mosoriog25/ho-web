import Image from "next/image";
import SectionHeading from "./SectionHeading";
import Reveal from "./Reveal";

// Fotos reales de trabajos H&O. Para cambiarlas: reemplaza los archivos en /public/images/gallery/
// (o edita las rutas aquí). Mantén proporciones similares para que el recorte se vea bien.
const pairs = [
  {
    title: "Volkswagen",
    before: { src: "/images/gallery/vw-antes.webp", alt: "Volkswagen con daño frontal antes de la reparación" },
    after: { src: "/images/gallery/vw-despues.webp", alt: "Volkswagen reparado y pintado" },
  },
  {
    title: "Chevrolet Aveo",
    before: { src: "/images/gallery/aveo-antes.webp", alt: "Chevrolet Aveo con la pintura del portón dañada" },
    after: { src: "/images/gallery/aveo-despues.webp", alt: "Chevrolet Aveo con pintura nueva" },
  },
];

const revisions = [
  { src: "/images/gallery/revision-suzuki.webp", alt: "Suzuki en la planta de revisión técnica", caption: "Suzuki" },
  { src: "/images/gallery/revision-ranger.webp", alt: "Ford Ranger en la planta de revisión técnica", caption: "Ford Ranger" },
  { src: "/images/gallery/revision-hyundai.webp", alt: "Hyundai en revisión técnica", caption: "Hyundai" },
  { src: "/images/gallery/revision-bmw.webp", alt: "BMW en la planta de revisión técnica", caption: "BMW" },
];

const sizes = "(min-width:1024px) 300px, 45vw";

export default function Gallery() {
  return (
    <section id="galeria" className="bg-navy-900 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal>
          <SectionHeading eyebrow="Galería" title="Nuestro trabajo" text="Trabajos reales de nuestros clientes." />
        </Reveal>

        <h3 className="mt-14 font-display text-xl font-bold uppercase tracking-wide text-gold-light">Carrocería y pintura</h3>
        <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-14">
          {pairs.map((p, i) => (
            <Reveal key={p.title} delay={i * 80}>
              <figure>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { img: p.before, label: "Antes" },
                    { img: p.after, label: "Después" },
                  ].map(({ img, label }) => (
                    <div key={label}>
                      <div className="relative aspect-square overflow-hidden rounded-md border border-gold/20 bg-navy-800">
                        <Image src={img.src} alt={img.alt} fill sizes={sizes} loading="lazy" className="object-cover transition-transform duration-700 hover:scale-[1.04]" />
                      </div>
                      <p className="mt-2 text-base font-semibold text-ivory">{label}</p>
                    </div>
                  ))}
                </div>
                <figcaption className="mt-1 text-base text-silver">{p.title}</figcaption>
              </figure>
            </Reveal>
          ))}
        </div>

        <h3 className="mt-16 font-display text-xl font-bold uppercase tracking-wide text-gold-light">Revisiones técnicas</h3>
        <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 lg:grid-cols-4 lg:gap-x-5">
          {revisions.map((r, i) => (
            <li key={r.src}>
              <Reveal delay={i * 70}>
                <figure>
                  <div className="relative aspect-[4/3] overflow-hidden rounded-md border border-gold/20 bg-navy-800">
                    <Image src={r.src} alt={r.alt} fill sizes="(min-width:1024px) 300px, 50vw" loading="lazy" className="object-cover transition-transform duration-700 hover:scale-[1.04]" />
                  </div>
                  <figcaption className="mt-2 text-base text-silver">{r.caption}</figcaption>
                </figure>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
