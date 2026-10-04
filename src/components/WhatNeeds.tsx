import { ArrowRight, Car, ChatCircleDots, CurrencyCircleDollar, Warning, Waveform, Wrench } from "@phosphor-icons/react/dist/ssr";
import ActionLink from "./ActionLink";
import ContactChooser from "./ContactChooser";
import Reveal from "./Reveal";
import { needs, type Need } from "@/config/needs";

const icons = { warning: Warning, noise: Waveform, wrench: Wrench, crash: Car, sell: CurrencyCircleDollar, question: ChatCircleDots } as const;
const row = "sweep group flex min-h-[5.5rem] w-full items-center gap-4 border-b border-gold/20 px-1 py-4 text-left sm:min-h-24 sm:gap-6";

function Row({ n }: { n: Need }) {
  const Icon = icons[n.icon];
  const inner = (
    <>
      <Icon size={36} weight="light" className="shrink-0 text-gold" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[1.35rem] font-bold leading-snug sm:text-2xl">{n.text}</span>
        <span className="mt-0.5 block text-base font-semibold text-gold-light">{n.label}</span>
      </span>
      <ArrowRight size={26} weight="bold" className="arrow shrink-0 text-gold" aria-hidden="true" />
    </>
  );
  if (n.action.kind === "whatsapp") return <ContactChooser kind="whatsapp" className={row}>{inner}</ContactChooser>;
  return <ActionLink kind={n.action.kind} service={n.action.service} className={row}>{inner}</ActionLink>;
}

export default function WhatNeeds() {
  return (
    <section id="que-necesita" aria-labelledby="que-necesita-t" className="bg-navy-900 pb-16 pt-6 sm:pb-24 lg:pt-12">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-[5fr_7fr] lg:gap-20">
        <Reveal className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="que-necesita-t" className="font-display text-[2.15rem] font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.4rem]">
            ¿Qué necesita tu auto?
          </h2>
          <p className="mt-5 max-w-[28rem] text-xl text-silver">
            Cuéntanos qué le pasa, con tus palabras. No hace falta saber de mecánica: te llevamos al paso que corresponde.
          </p>
        </Reveal>
        <ul className="border-t border-gold/20">
          {needs.map((n, i) => (
            <li key={n.id}>
              <Reveal delay={i * 50}><Row n={n} /></Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
