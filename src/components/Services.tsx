import SectionHeading from "./SectionHeading";
import Reveal from "./Reveal";
import ServiceIcon from "./ServiceIcon";
import { business } from "@/config/business";
import { services } from "@/config/services";

export default function Services() {
  return (
    <section id="servicios" className="relative bg-navy-900 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal>
          <SectionHeading eyebrow="Nuestros servicios" title="Todo lo que tu auto necesita" text={`${business.serviceArea}.`} />
        </Reveal>

        <ul className="mt-14 grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 xl:gap-x-0 xl:gap-y-0">
          {services.map(({ icon, title, text }, i) => (
            <li key={title} className="xl:border-l xl:border-gold/25 xl:px-6 xl:first:border-l-0 xl:first:pl-0">
              <Reveal delay={i * 60}>
                <article className="group flex items-start gap-5 border-b border-gold/15 py-6 xl:flex-col xl:items-start xl:gap-6 xl:border-b-0 xl:py-2">
                  <span className="shrink-0 text-gold transition-colors duration-300 group-hover:text-gold-light"><ServiceIcon name={icon} /></span>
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
