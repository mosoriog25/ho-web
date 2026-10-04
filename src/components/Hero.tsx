import Image from "next/image";
import { ChatCircleDots, Phone, ShieldCheck, UsersThree, Wrench } from "@phosphor-icons/react/dist/ssr";
import ContactChooser from "./ContactChooser";
import { bookingEnabled } from "@/config/booking";

const points = [
  { icon: ShieldCheck, label: "Trabajo confiable" },
  { icon: ChatCircleDots, label: "Atención personalizada" },
  { icon: UsersThree, label: "Experiencia y compromiso" },
];

export default function Hero() {
  return (
    <section id="inicio" className="relative isolate overflow-hidden bg-navy-950">
      {/* Foto real del taller. Reemplazar public/images/hero/taller.webp por una foto más grande cuando exista. */}
      <div className="absolute inset-0 -z-10 lg:left-[30%] lg:[mask-image:linear-gradient(to_right,transparent,#000_32%)]">
        <Image
          src="/images/hero/taller.webp"
          alt="Interior del taller H&O con vehículos en reparación"
          fill
          priority
          sizes="(min-width:1024px) 66vw, 100vw"
          className="settle object-cover object-[72%_center] opacity-50 lg:opacity-95"
        />
        {/* Integración: azul marino desde la izquierda, viñeta arriba y abajo */}
        <div className="absolute inset-0 bg-navy-950/45 lg:bg-navy-900/25" />
        <div className="absolute inset-0 bg-gradient-to-b from-navy-950/85 via-navy-950/30 to-navy-950 lg:bg-gradient-to-r lg:from-navy-950 lg:via-navy-950/35 lg:to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-navy-950 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-navy-950/80 to-transparent" />
      </div>

      {/* Geometría dorada de la marca */}
      <div aria-hidden="true" className="pointer-events-none absolute right-0 top-0 -z-10 hidden h-full w-[34%] lg:block">
        <div className="absolute right-[6%] top-0 h-[46%] w-[3px] origin-top -skew-x-[28deg] bg-gradient-to-b from-gold/80 to-transparent" />
        <div className="absolute right-[10%] top-0 h-[30%] w-px origin-top -skew-x-[28deg] bg-gradient-to-b from-gold/50 to-transparent" />
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-[34%] -z-10 hidden h-[3px] w-[28%] bg-gradient-to-r from-gold/70 to-transparent lg:block" />

      <div className="mx-auto flex min-h-[100svh] max-w-7xl items-center px-5 pb-14 pt-28 sm:px-8 lg:pb-16 lg:pt-24">
        <div className="w-full min-w-0 max-w-[44rem]">
          <p className="rise text-sm font-bold uppercase tracking-[0.22em] text-gold-light" style={{ "--i": 0 } as React.CSSProperties}>
            H&amp;O Servicio Automotriz
          </p>
          <h1
            className="rise mt-5 font-display text-[clamp(2.1rem,9.2vw,3.4rem)] font-extrabold uppercase leading-[1.04] tracking-tight sm:text-[3.4rem] lg:text-[clamp(2.9rem,4.4vw,4.2rem)]"
            style={{ "--i": 1 } as React.CSSProperties}
          >
            Soluciones
            <br />
            para tu auto,
            <br />
            <span className="text-gold-light">sin</span>
            <br />
            <span className="text-gold-light">complicaciones</span>
          </h1>
          <div className="rise mt-7 max-w-[34rem]" style={{ "--i": 2 } as React.CSSProperties}>
            <p className="text-xl leading-relaxed text-ivory sm:text-[1.35rem]">
              Mantención, reparaciones y todo lo que tu auto necesita en un solo lugar.
            </p>
            <p className="mt-2 text-lg text-silver">Trabajo confiable, transparente y de calidad.</p>
          </div>

          <div className="rise mt-9 flex flex-col gap-4 sm:flex-row" style={{ "--i": 3 } as React.CSSProperties}>
            <a
              href={bookingEnabled ? "/agendar" : "#contacto"}
              className="press inline-flex min-h-14 items-center justify-center gap-3 rounded-md bg-gold px-8 text-base font-bold uppercase tracking-wider text-navy-950 shadow-lg shadow-black/40 hover:bg-gold-light"
            >
              <Wrench size={22} weight="bold" aria-hidden="true" /> Agendar servicio
            </a>
            <ContactChooser
              kind="call"
              className="press inline-flex min-h-14 items-center justify-center gap-3 rounded-md border-2 border-gold/80 bg-navy-950/50 px-8 text-base font-bold uppercase tracking-wider text-ivory backdrop-blur-sm hover:bg-gold hover:text-navy-950"
            >
              <Phone size={22} weight="bold" aria-hidden="true" /> Llamar ahora
            </ContactChooser>
          </div>

          <ul className="rise mt-12 grid max-w-[36rem] gap-4 border-t border-gold/25 pt-7 sm:grid-cols-3 sm:gap-6" style={{ "--i": 4 } as React.CSSProperties}>
            {points.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-3">
                <Icon size={34} weight="light" className="shrink-0 text-gold" aria-hidden="true" />
                <span className="text-base font-medium leading-snug">{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
