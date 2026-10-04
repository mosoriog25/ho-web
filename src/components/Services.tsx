import { CalendarCheck, Camera, ChatCircleDots } from "@phosphor-icons/react/dist/ssr";
import ActionLink from "./ActionLink";
import ContactChooser from "./ContactChooser";
import Reveal from "./Reveal";
import ServiceIcon from "./ServiceIcon";
import Stripes from "./Stripes";
import { business } from "@/config/business";
import { services } from "@/config/services";

const btn = "press inline-flex min-h-14 items-center justify-center gap-2.5 rounded-md border-2 px-5 text-base font-bold";
const gold = `${btn} border-gold bg-gold text-navy-950 hover:bg-gold-light`;
const ghost = `${btn} border-gold/60 text-ivory hover:bg-gold hover:text-navy-950`;

/**
 * Presentación editorial de los servicios reales (src/config/services.ts).
 * Cada servicio ofrece solo las acciones que le corresponden: pedir hora, cotizar o hablar con H&O.
 */
export default function Services() {
  return (
    <section id="servicios" aria-labelledby="servicios-t" className="bg-navy-950 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal className="max-w-3xl">
          <p className="flex items-center gap-3 text-sm font-bold uppercase tracking-[0.2em] text-gold-light"><Stripes /> Nuestros servicios</p>
          <h2 id="servicios-t" className="mt-4 font-display text-[2.15rem] font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.4rem]">Todo lo que tu auto necesita</h2>
          <p className="mt-4 text-xl text-silver">{business.serviceArea}.</p>
        </Reveal>

        <ul className="mt-10 border-t border-gold/30 sm:mt-14">
          {services.map((s, i) => (
            <li key={s.id} className="border-b border-gold/20">
              <Reveal delay={i * 40}>
                <article className="group grid gap-4 py-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,3fr)] lg:items-center lg:gap-10 lg:py-9">
                  <div className="flex items-center gap-5">
                    <span className="shrink-0 text-gold transition-colors duration-300 group-hover:text-gold-light"><ServiceIcon name={s.icon} size={68} iconSize={32} /></span>
                    <h3 className="font-display text-[1.6rem] font-extrabold uppercase leading-tight tracking-wide sm:text-3xl">{s.title}</h3>
                  </div>
                  <p className="max-w-[26rem] text-xl text-silver">{s.text}</p>
                  <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
                    {s.bookable && (
                      <ActionLink kind="agendar" service={s.id} className={gold}>
                        <CalendarCheck size={22} weight="bold" aria-hidden="true" /> Pedir hora
                      </ActionLink>
                    )}
                    {s.quotable && (
                      <ActionLink kind="cotizar" service={s.id} className={s.bookable ? ghost : gold}>
                        <Camera size={22} weight="bold" aria-hidden="true" /> Cotizar
                      </ActionLink>
                    )}
                    {s.contactOnly && (
                      <ContactChooser kind="whatsapp" className={ghost}>
                        <ChatCircleDots size={22} weight="bold" aria-hidden="true" /> Hablar con H&amp;O
                      </ContactChooser>
                    )}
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
