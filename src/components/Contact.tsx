import { Clock, EnvelopeSimple, InstagramLogo, MapPin, MapTrifold, Phone, WhatsappLogo } from "@phosphor-icons/react/dist/ssr";
import SectionHeading from "./SectionHeading";
import Reveal from "./Reveal";
import ServiceForm from "./ServiceForm";
import { bookingEnabled } from "@/config/booking";
import { business, contacts, telHref, whatsappUrl } from "@/config/business";

const row =
  "press group flex min-h-[4.75rem] items-center gap-5 rounded-md border border-gold/30 bg-navy-900 px-5 py-3 hover:border-gold hover:bg-navy-800";
const label = "block text-sm font-semibold uppercase tracking-[0.14em] text-silver";

export default function Contact() {
  return (
    <section id="contacto" className="bg-navy-950 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal>
          <SectionHeading
            eyebrow="Contáctanos"
            title="Agenda tu servicio"
            text="Estamos listos para ayudarte. Escríbenos o llámanos."
          />
        </Reveal>

        <div className="mt-12 grid gap-10 lg:grid-cols-[5fr_6fr] lg:gap-14">
          <Reveal>
            <div className="flex flex-col gap-4">
              {contacts.map((c) => (
                <div key={c.id} className="rounded-md border border-gold/30 bg-navy-900 p-5">
                  <span className={label}>{c.name}</span>
                  <a href={telHref(c)} className="mt-1 block text-xl font-bold hover:text-gold-light sm:text-2xl">{c.phoneDisplay}</a>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <a href={telHref(c)} className="press flex min-h-14 items-center justify-center gap-2 rounded-md border-2 border-gold/80 text-base font-bold hover:bg-gold hover:text-navy-950">
                      <Phone size={22} weight="bold" aria-hidden="true" /> Llamar
                    </a>
                    <a href={whatsappUrl(c)} target="_blank" rel="noopener noreferrer" className="press flex min-h-14 items-center justify-center gap-2 rounded-md bg-gold text-base font-bold text-navy-950 hover:bg-gold-light">
                      <WhatsappLogo size={24} weight="fill" aria-hidden="true" /> WhatsApp
                    </a>
                  </div>
                </div>
              ))}
              <a href={`mailto:${business.email}`} className={row}>
                <EnvelopeSimple size={36} weight="light" className="shrink-0 text-gold" aria-hidden="true" />
                <span className="min-w-0"><span className={label}>Email</span><span className="block break-all text-lg font-semibold sm:text-xl">{business.email}</span></span>
              </a>
              <a href={business.instagramUrl} target="_blank" rel="noopener noreferrer" className={row}>
                <InstagramLogo size={36} weight="light" className="shrink-0 text-gold" aria-hidden="true" />
                <span><span className={label}>Instagram</span><span className="text-xl font-semibold">{business.instagram}</span></span>
              </a>

              <div className="mt-2 flex flex-col gap-4 border-t border-gold/20 pt-6 text-lg">
                {business.serviceArea && (
                  <p className="flex items-center gap-4"><MapTrifold size={28} weight="light" className="shrink-0 text-gold" aria-hidden="true" /><span>{business.serviceArea}</span></p>
                )}
                {business.address && (
                  <p className="flex items-center gap-4"><MapPin size={28} weight="light" className="shrink-0 text-gold" aria-hidden="true" />{business.mapsUrl ? <a href={business.mapsUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-gold underline-offset-4">{business.address}</a> : business.address}</p>
                )}
                {business.schedule && (
                  <p className="flex items-center gap-4"><Clock size={28} weight="light" className="shrink-0 text-gold" aria-hidden="true" />{business.schedule}</p>
                )}
              </div>
            </div>
          </Reveal>
          <Reveal delay={100}>
            {bookingEnabled ? (
              <div className="rounded-md border border-gold/30 bg-navy-900 p-6 sm:p-8">
                <h3 className="font-display text-2xl font-bold">Pide tu hora</h3>
                <p className="mt-2 text-lg text-silver">Elige el servicio, el día y la hora en pocos pasos. H&amp;O revisa tu solicitud y te confirma.</p>
                <a href="/agendar" className="press mt-6 flex min-h-16 items-center justify-center rounded-md bg-gold px-6 text-base font-bold uppercase tracking-wider text-navy-950 hover:bg-gold-light">Agendar servicio</a>
                <a href="/cotizar" className="press mt-3 flex min-h-14 items-center justify-center rounded-md border-2 border-gold/80 px-6 text-base font-bold hover:bg-gold hover:text-navy-950">Cotizar mi servicio</a>
              </div>
            ) : (
              <ServiceForm />
            )}
          </Reveal>
        </div>
      </div>
    </section>
  );
}
