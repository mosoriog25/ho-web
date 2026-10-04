import { ChatsCircle, Clock, Medal, ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import Reveal from "./Reveal";
import Stripes from "./Stripes";

const items = [
  { icon: ShieldCheck, title: "Confianza", text: "Trabajo transparente y de calidad." },
  { icon: Clock, title: "Ahorro de tiempo", text: "Todo en un solo lugar." },
  { icon: ChatsCircle, title: "Atención cercana", text: "Te explicamos todo de forma simple." },
  { icon: Medal, title: "Experiencia", text: "Profesionales comprometidos." },
];

export default function About() {
  return (
    <section id="nosotros" aria-labelledby="nosotros-t" className="relative overflow-hidden bg-navy-950 py-16 sm:py-24">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[5fr_7fr] lg:gap-20">
        <Reveal>
          <p className="flex items-center gap-3 text-sm font-bold uppercase tracking-[0.2em] text-gold-light"><Stripes /> Por qué elegir <span translate="no">H&amp;O</span></p>
          <h2 id="nosotros-t" className="mt-4 font-display text-[2.15rem] font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.4rem]">Tu auto en buenas manos</h2>
          <p className="mt-5 max-w-[30rem] text-xl text-silver">Somos Diego Hofer y Cristóbal Hofer, hermanos y fundadores de HO Motors. Compartimos una pasión por el mundo automotriz y creamos este proyecto para entregar un servicio cercano, confiable y transparente. Nuestro objetivo es hacer más fácil todo lo relacionado con tu vehículo, acompañándote con soluciones simples, atención personalizada y compromiso en cada trabajo.</p>
        </Reveal>
        <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:gap-x-10 sm:gap-y-9 lg:pt-4">
          {items.map(({ icon: Icon, title, text }, i) => (
            <li key={title}>
              <Reveal delay={i * 70}>
                <div className="border-t-2 border-gold/70 pt-5">
                  <Icon size={38} weight="light" className="text-gold" aria-hidden="true" />
                  <h3 className="mt-3 font-display text-lg font-bold uppercase leading-snug tracking-wide sm:text-xl">{title}</h3>
                  <p className="mt-1.5 text-lg text-silver sm:text-xl">{text}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
