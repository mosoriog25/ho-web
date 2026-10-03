import { Drop, Gear, Handshake, ListChecks, PaintBrushBroad, Wrench } from "@phosphor-icons/react/dist/ssr";
import SectionHeading from "./SectionHeading";
import Reveal from "./Reveal";
import { business } from "@/config/business";

const services = [
  { icon: Wrench, title: "Mantención", text: "Para un mejor rendimiento y mayor vida útil." },
  { icon: ListChecks, title: "Revisiones técnicas", text: "Preparación y asesoría completa." },
  { icon: Gear, title: "Reparaciones", text: "Soluciones rápidas y confiables." },
  { icon: PaintBrushBroad, title: "Carrocería y pintura", text: "Reparamos golpes y devolvemos el color." },
  { icon: Handshake, title: "Consignación", text: "Te ayudamos a vender tu auto." },
  { icon: Drop, title: "Lavado de auto", text: "Tu auto siempre como nuevo." },
];

export default function Services() {
  return (
    <section id="servicios" className="relative bg-navy-900 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal>
          <SectionHeading eyebrow="Nuestros servicios" title="Todo lo que tu auto necesita" text={`${business.serviceArea}.`} />
        </Reveal>

        <ul className="mt-14 grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 xl:gap-x-0 xl:gap-y-0">
          {services.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="xl:border-l xl:border-gold/25 xl:px-6 xl:first:border-l-0 xl:first:pl-0">
              <Reveal delay={i * 60}>
                <article className="group flex items-start gap-5 border-b border-gold/15 py-6 xl:flex-col xl:items-start xl:gap-6 xl:border-b-0 xl:py-2">
                  {/* Hexágono: cita directa de los íconos de la publicación original */}
                  <span className="relative grid size-[4.5rem] shrink-0 place-items-center text-gold transition-colors duration-300 group-hover:text-gold-light">
                    <svg viewBox="0 0 72 72" className="absolute inset-0 size-full" aria-hidden="true">
                      <polygon points="36,3 66,19.5 66,52.5 36,69 6,52.5 6,19.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                    </svg>
                    <Icon size={34} weight="light" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-bold uppercase leading-tight tracking-wide">{title}</h3>
                    <p className="mt-2 text-base text-silver sm:text-[1.05rem]">{text}</p>
                  </div>
                </article>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
