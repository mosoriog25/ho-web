import Image from "next/image";
import { Phone, WhatsappLogo } from "@phosphor-icons/react/dist/ssr";
import { Reveal } from "./home/motion";
import { container, eyebrow, h2 } from "./home/ui";
import { contacts, telHref, whatsappUrl, WHATSAPP_INTRO } from "@/config/business";

const link =
  "inline-flex min-h-11 items-center gap-1.5 rounded-[6px] text-[14px] font-semibold text-carbon underline decoration-orange decoration-2 underline-offset-[6px] transition-colors duration-200 ease-ho hover:text-graphite";

/** Nosotros: compacto, humano y con datos reales. */
const portraits: Record<string, string> = {
  diego: "/images/ho/nosotros/diego-hofer.webp",
  cristobal: "/images/ho/nosotros/cristobal-hofer.webp",
};

export default function About() {
  return (
    <section id="nosotros" aria-labelledby="nosotros-t" className="bg-warm py-16 sm:py-24">
      <div className={`${container} grid gap-10 lg:grid-cols-[7fr_5fr] lg:gap-16`}>
        <Reveal>
          <p className={`${eyebrow} text-graphite`}><span aria-hidden="true" className="size-1.5 rounded-full bg-orange" /> Nosotros</p>
          <h2 id="nosotros-t" className={`${h2} mt-4`}>Dos hermanos. Un solo contacto.</h2>
          {/* Texto oficial entregado por H&O: no reemplazar ni reinterpretar. */}
          <p className="mt-6 max-w-[36rem] text-[1.0625rem] leading-relaxed text-graphite">Somos Diego Hofer y Cristóbal Hofer, hermanos y fundadores de HO Motors. Compartimos una pasión por el mundo automotriz y creamos este proyecto para entregar un servicio cercano, confiable y transparente. Nuestro objetivo es hacer más fácil todo lo relacionado con tu vehículo, acompañándote con soluciones simples, atención personalizada y compromiso en cada trabajo.</p>
        </Reveal>

        <ul className="flex flex-col gap-4 lg:pt-10">
          {contacts.map((c, i) => (
            <li key={c.id}>
              <Reveal delay={0.06 * (i + 1)}>
                <div className="rounded-[16px] border border-mist bg-white p-5">
                  <div className="flex items-center gap-4">
                    <Image
                      src={portraits[c.id]}
                      alt={`Retrato de ${c.name}`}
                      width={96}
                      height={96}
                      sizes="96px"
                      className="size-20 shrink-0 rounded-[12px] bg-mist object-cover grayscale sm:size-24"
                    />
                    <div className="min-w-0">
                      <p className="text-[1.375rem] font-extrabold leading-tight text-carbon">{c.name}</p>
                      <p className="mt-0.5 text-[13px] text-graphite/70">Hermano y fundador</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-x-6 border-t border-mist pt-2">
                    <a href={telHref(c)} className={link}><Phone size={16} weight="bold" aria-hidden="true" /> {c.phoneDisplay}</a>
                    <a href={whatsappUrl(c, WHATSAPP_INTRO)} target="_blank" rel="noopener noreferrer" className={link}><WhatsappLogo size={16} weight="fill" aria-hidden="true" /> WhatsApp</a>
                  </div>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
