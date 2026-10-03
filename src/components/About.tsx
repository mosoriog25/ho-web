import { ChatsCircle, Clock, Medal, ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import SectionHeading from "./SectionHeading";
import Reveal from "./Reveal";

const items = [
  { icon: ShieldCheck, title: "Confianza", text: "Trabajo transparente y de calidad." },
  { icon: Clock, title: "Ahorro de tiempo", text: "Todo en un solo lugar." },
  { icon: ChatsCircle, title: "Atención cercana", text: "Te explicamos todo de forma simple." },
  { icon: Medal, title: "Experiencia", text: "Profesionales comprometidos." },
];

export default function About() {
  return (
    <section id="nosotros" className="relative overflow-hidden bg-navy-950 py-20 sm:py-28">
      {/* Línea diagonal dorada, eco de la gráfica de la marca */}
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 top-0 hidden h-full w-40 origin-top -skew-x-[28deg] border-l border-gold/20 lg:block" />
      <div className="mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 lg:grid-cols-[5fr_7fr] lg:gap-20">
        <Reveal>
          <SectionHeading
            eyebrow="Por qué elegir H&O"
            title="Tu auto en buenas manos"
            text="Nos enfocamos en un servicio claro, honesto y de calidad, para que manejes tranquilo."
          />
        </Reveal>
        <ul className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:pt-6">
          {items.map(({ icon: Icon, title, text }, i) => (
            <li key={title}>
              <Reveal delay={i * 70}>
                <div className="border-t-2 border-gold/70 pt-6">
                  <Icon size={44} weight="light" className="text-gold" aria-hidden="true" />
                  <h3 className="mt-5 font-display text-xl font-bold uppercase tracking-wide">{title}</h3>
                  <p className="mt-2 text-lg text-silver">{text}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
