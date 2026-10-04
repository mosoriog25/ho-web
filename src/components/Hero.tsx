import Image from "next/image";
import { CalendarCheck, ChatCircleDots, Camera, Phone, ShieldCheck, UsersThree, WhatsappLogo } from "@phosphor-icons/react/dist/ssr";
import ActionLink from "./ActionLink";
import ContactChooser from "./ContactChooser";
import Stripes from "./Stripes";

const points = [
  { icon: ShieldCheck, label: "Trabajo confiable" },
  { icon: ChatCircleDots, label: "Atención personalizada" },
  { icon: UsersThree, label: "Experiencia y compromiso" },
];

const rise = (i: number) => ({ "--i": i }) as React.CSSProperties;

export default function Hero() {
  return (
    <section id="inicio" className="relative isolate overflow-hidden bg-navy-950">
      {/* Fotografía real del taller. Resolución limitada: se trata con recorte diagonal y capas de azul para no mostrar más detalle del que hay.
          Reemplazar public/images/hero/taller.webp por el original en alta resolución cuando exista. */}
      <div className="relative aspect-[16/10] w-full [clip-path:polygon(0_0,100%_0,100%_88%,0_100%)] lg:absolute lg:inset-y-0 lg:right-0 lg:aspect-auto lg:w-[60%] lg:[clip-path:polygon(15%_0,100%_0,100%_100%,0_100%)]">
        <Image
          src="/images/hero/taller.webp"
          alt="Interior del taller H&O: una camioneta Mazda BT-50 y otro auto en el área de trabajo"
          fill
          priority
          fetchPriority="high"
          quality={55}
          sizes="(min-width:1024px) 60vw, 100vw"
          className="settle object-cover object-[70%_50%] saturate-[0.85]"
        />
        <div className="absolute inset-0 bg-navy-950/35" />
        <div className="absolute inset-0 bg-gradient-to-b from-navy-950/85 via-transparent to-navy-950/60 lg:bg-gradient-to-r lg:from-navy-950 lg:via-navy-950/25 lg:to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-navy-950 to-transparent lg:hidden" />
      </div>
      {/* Hilo dorado sobre el corte diagonal (se dibuja una vez al cargar) */}
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute left-0 top-0 aspect-[16/10] w-full lg:hidden">
        <line x1="0" y1="100" x2="100" y2="88" stroke="var(--color-gold)" strokeWidth="0.6" pathLength={1} className="trace" />
      </svg>
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-y-0 right-0 hidden w-[60%] lg:block">
        <line x1="15" y1="0" x2="0" y2="100" stroke="var(--color-gold)" strokeWidth="0.2" pathLength={1} className="trace" />
      </svg>

      <div className="relative z-10 mx-auto mt-2 max-w-7xl px-5 pb-14 sm:px-8 lg:mt-0 lg:flex lg:min-h-[100svh] lg:items-center lg:pb-16 lg:pt-24">
        <div className="min-w-0 max-w-[40rem]">
          <p className="rise flex items-center gap-3 text-sm font-bold uppercase tracking-[0.22em] text-gold-light" style={rise(0)} translate="no">
            <Stripes /> H&amp;O Servicio Automotriz
          </p>
          <h1 className="rise mt-4 font-display text-[clamp(2.05rem,9.2vw,3.4rem)] font-extrabold uppercase leading-[1.03] tracking-tight sm:text-[3.4rem] lg:text-[clamp(2.9rem,4.4vw,4.3rem)]" style={rise(1)}>
            Soluciones
            <br />
            para tu auto,
            <br />
            <span className="text-gold-light">sin complicaciones</span>
          </h1>
          <p className="rise mt-4 max-w-[32rem] text-lg leading-snug text-ivory sm:mt-5 sm:text-[1.3rem] sm:leading-relaxed" style={rise(2)}>
            Mantención, reparaciones y todo lo que tu auto necesita en un solo lugar. Trabajo confiable, transparente y de calidad.
          </p>

          <div className="rise mt-8 flex flex-col gap-3 sm:flex-row" style={rise(3)}>
            <ActionLink kind="agendar" className="press inline-flex min-h-16 items-center justify-center gap-3 rounded-md bg-gold px-8 text-base font-bold uppercase tracking-wider text-navy-950 shadow-lg shadow-black/40 hover:bg-gold-light">
              <CalendarCheck size={24} weight="bold" aria-hidden="true" /> Agendar servicio
            </ActionLink>
            <ActionLink kind="cotizar" className="press inline-flex min-h-16 items-center justify-center gap-3 rounded-md border-2 border-gold/80 bg-navy-950/60 px-8 text-base font-bold uppercase tracking-wider text-ivory hover:bg-gold hover:text-navy-950">
              <Camera size={24} weight="bold" aria-hidden="true" /> Cotizar
            </ActionLink>
          </div>

          {/* Contacto inmediato: presente, pero sin competir con las dos acciones principales */}
          <div className="rise mt-4 text-lg text-silver" style={rise(4)}>
            <p>¿Prefieres hablar?</p>
            <div className="-ml-2.5 mt-0.5 flex flex-wrap items-center">
              <ContactChooser kind="call" className="press inline-flex min-h-12 items-center gap-1.5 rounded-md px-2.5 font-semibold text-ivory underline decoration-gold/60 underline-offset-4 hover:text-gold-light">
                <Phone size={20} weight="bold" className="text-gold" aria-hidden="true" /> Llamar
              </ContactChooser>
              <ContactChooser kind="whatsapp" className="press inline-flex min-h-12 items-center gap-1.5 rounded-md px-2.5 font-semibold text-ivory underline decoration-gold/60 underline-offset-4 hover:text-gold-light">
                <WhatsappLogo size={20} weight="fill" className="text-gold" aria-hidden="true" /> WhatsApp
              </ContactChooser>
            </div>
          </div>

          <ul className="rise mt-9 grid max-w-[34rem] gap-3 border-t border-gold/25 pt-6 sm:grid-cols-3 sm:gap-5" style={rise(5)}>
            {points.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-3">
                <Icon size={30} weight="light" className="shrink-0 text-gold" aria-hidden="true" />
                <span className="text-base font-medium leading-snug">{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
