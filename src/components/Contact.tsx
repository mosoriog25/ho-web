import { ArrowRight, EnvelopeSimple, InstagramLogo, MapTrifold, Phone, WhatsappLogo } from "@phosphor-icons/react/dist/ssr";
import ActionLink from "./ActionLink";
import ServiceForm from "./ServiceForm";
import { Reveal } from "./home/motion";
import { btnOutlineLight, btnPrimary, container, h2 } from "./home/ui";
import { bookingEnabled } from "@/config/booking";
import { business, contacts, telHref, whatsappUrl, WHATSAPP_INTRO } from "@/config/business";

const label = "block text-[11px] font-bold uppercase tracking-[0.18em] text-steel";
const line = "group flex min-h-[4.25rem] items-center gap-4 border-b border-white/15 py-3 transition-colors duration-200 ease-ho hover:text-orange";

/** Cierre: carbón, un contacto claro. */
export default function Contact() {
  return (
    <section id="contacto" aria-labelledby="contacto-t" className="ho-dark bg-carbon py-16 text-white sm:py-24">
      <div className={`${container} grid gap-12 lg:grid-cols-[6fr_5fr] lg:gap-16`}>
        <Reveal>
          <p className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.2em] text-steel"><span aria-hidden="true" className="size-1.5 rounded-full bg-orange" /> Contacto</p>
          <h2 id="contacto-t" className={`${h2} mt-4 text-[clamp(2.2rem,6vw,4.6rem)]`}>Agenda tu servicio.</h2>
          <p className="mt-5 max-w-[26rem] text-[15px] leading-relaxed text-steel">Estamos listos para ayudarte. Escríbenos o llámanos.</p>

          {bookingEnabled ? (
            <div className="mt-8 grid gap-3 sm:max-w-md sm:grid-cols-2">
              <ActionLink kind="agendar" className={btnPrimary}>
                Agendar hora <ArrowRight size={18} weight="bold" className="transition-transform duration-200 ease-ho group-hover:translate-x-0.5" aria-hidden="true" />
              </ActionLink>
              <ActionLink kind="cotizar" className={btnOutlineLight}>Cotizar</ActionLink>
            </div>
          ) : (
            <div className="mt-8"><ServiceForm /></div>
          )}

          {business.serviceArea && (
            <p className="mt-8 flex items-center gap-3 text-[15px] text-steel"><MapTrifold size={22} weight="regular" className="shrink-0 text-white" aria-hidden="true" />{business.serviceArea}</p>
          )}
        </Reveal>

        <Reveal delay={0.08}>
          <h3 className="text-[1.375rem] font-extrabold">O habla directo con nosotros</h3>
          <ul className="mt-5 flex flex-col gap-4">
            {contacts.map((c) => (
              <li key={c.id} className="rounded-[16px] border border-white/15 p-5">
                <p className={label}>{c.name}</p>
                <a href={telHref(c)} className="mt-1 flex min-h-11 items-center text-[1.6rem] font-extrabold tracking-tight transition-colors duration-200 ease-ho hover:text-orange">{c.phoneDisplay}</a>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <a href={telHref(c)} className="flex min-h-12 items-center justify-center gap-2 rounded-[6px] border border-white/40 text-sm font-bold transition-[background-color,color,transform] duration-200 ease-ho hover:bg-white hover:text-carbon active:scale-[0.97]">
                    <Phone size={18} weight="bold" aria-hidden="true" /> Llamar
                  </a>
                  <a href={whatsappUrl(c, WHATSAPP_INTRO)} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-center gap-2 rounded-[6px] bg-white text-sm font-bold text-carbon transition-[background-color,transform] duration-200 ease-ho hover:bg-mist active:scale-[0.97]">
                    <WhatsappLogo size={20} weight="fill" aria-hidden="true" /> WhatsApp
                  </a>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <a href={`mailto:${business.email}`} className={line}>
              <EnvelopeSimple size={26} weight="regular" className="shrink-0 text-orange" aria-hidden="true" />
              <span className="min-w-0"><span className={label}>Email</span><span className="block break-words text-base font-semibold">{business.email}</span></span>
            </a>
            <a href={business.instagramUrl} target="_blank" rel="noopener noreferrer" className={line}>
              <InstagramLogo size={26} weight="regular" className="shrink-0 text-orange" aria-hidden="true" />
              <span><span className={label}>Instagram</span><span className="block text-base font-semibold">{business.instagram}</span></span>
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
