import Image from "next/image";
import { CalendarCheck, Camera, Clock, EnvelopeSimple, InstagramLogo, MapPin, MapTrifold, Phone, WhatsappLogo } from "@phosphor-icons/react/dist/ssr";
import ActionLink from "./ActionLink";
import Reveal from "./Reveal";
import ServiceForm from "./ServiceForm";
import { bookingEnabled } from "@/config/booking";
import { business, contacts, telHref, whatsappUrl, WHATSAPP_INTRO } from "@/config/business";

const label = "block text-sm font-semibold uppercase tracking-[0.14em] text-silver";
const line = "press group flex min-h-[4.5rem] items-center gap-4 border-b border-gold/20 py-3 hover:text-gold-light";

export default function Contact() {
  return (
    <section id="contacto" aria-labelledby="contacto-t" className="relative overflow-hidden bg-navy-950 py-16 sm:py-24">
      {/* Sello de la marca, muy tenue, como cierre */}
      <Image src="/images/branding/badge.png" alt="" width={512} height={512} aria-hidden="true" loading="lazy" className="pointer-events-none absolute -right-24 -top-10 hidden size-[34rem] opacity-[0.05] lg:block" />
      <div className="relative mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[6fr_5fr] lg:gap-20">
        <Reveal>
          <h2 id="contacto-t" className="font-display text-[2.4rem] font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-[4.2rem]">
            Agenda tu servicio
          </h2>
          <p className="mt-5 max-w-[30rem] text-xl text-silver">Estamos listos para ayudarte. Escríbenos o llámanos.</p>

          {bookingEnabled ? (
            <div className="mt-8 flex flex-col gap-3 sm:max-w-md">
              <ActionLink kind="agendar" className="press inline-flex min-h-[4.5rem] items-center justify-center gap-3 rounded-md bg-gold px-8 text-lg font-bold uppercase tracking-wider text-navy-950 hover:bg-gold-light">
                <CalendarCheck size={26} weight="bold" aria-hidden="true" /> Agendar servicio
              </ActionLink>
              <ActionLink kind="cotizar" className="press inline-flex min-h-16 items-center justify-center gap-3 rounded-md border-2 border-gold/80 px-8 text-base font-bold uppercase tracking-wider hover:bg-gold hover:text-navy-950">
                <Camera size={24} weight="bold" aria-hidden="true" /> Cotizar con fotos
              </ActionLink>
            </div>
          ) : (
            <div className="mt-8"><ServiceForm /></div>
          )}

          <div className="mt-8 flex flex-col gap-3 text-lg">
            {business.serviceArea && <p className="flex items-center gap-3"><MapTrifold size={26} weight="light" className="shrink-0 text-gold" aria-hidden="true" />{business.serviceArea}</p>}
            {business.address && <p className="flex items-center gap-3"><MapPin size={26} weight="light" className="shrink-0 text-gold" aria-hidden="true" />{business.mapsUrl ? <a href={business.mapsUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-gold underline-offset-4">{business.address}</a> : business.address}</p>}
            {business.schedule && <p className="flex items-center gap-3"><Clock size={26} weight="light" className="shrink-0 text-gold" aria-hidden="true" />{business.schedule}</p>}
          </div>
        </Reveal>

        <Reveal delay={100}>
          <h3 className="font-display text-2xl font-bold">O habla directo con nosotros</h3>
          <ul className="mt-5 flex flex-col gap-4">
            {contacts.map((c) => (
              <li key={c.id} className="border-t-2 border-gold/70 bg-navy-900 p-5">
                <p className={label}>{c.name}</p>
                <a href={telHref(c)} className="mt-1 flex min-h-12 items-center font-display text-2xl font-bold hover:text-gold-light sm:text-[1.7rem]">{c.phoneDisplay}</a>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <a href={telHref(c)} className="press flex min-h-14 items-center justify-center gap-2 rounded-md border-2 border-gold/80 text-base font-bold hover:bg-gold hover:text-navy-950">
                    <Phone size={22} weight="bold" aria-hidden="true" /> Llamar
                  </a>
                  <a href={whatsappUrl(c, WHATSAPP_INTRO)} target="_blank" rel="noopener noreferrer" className="press flex min-h-14 items-center justify-center gap-2 rounded-md bg-gold text-base font-bold text-navy-950 hover:bg-gold-light">
                    <WhatsappLogo size={24} weight="fill" aria-hidden="true" /> WhatsApp
                  </a>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <a href={`mailto:${business.email}`} className={line}>
              <EnvelopeSimple size={30} weight="light" className="shrink-0 text-gold" aria-hidden="true" />
              <span className="min-w-0"><span className={label}>Email</span><span className="block break-words text-lg font-semibold">{business.email}</span></span>
            </a>
            <a href={business.instagramUrl} target="_blank" rel="noopener noreferrer" className={line}>
              <InstagramLogo size={30} weight="light" className="shrink-0 text-gold" aria-hidden="true" />
              <span><span className={label}>Instagram</span><span className="block text-lg font-semibold">{business.instagram}</span></span>
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
