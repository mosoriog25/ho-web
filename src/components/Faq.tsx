import { Plus } from "@phosphor-icons/react/dist/ssr";
import Reveal from "./Reveal";
import { bookingEnabled, quoteEnabled } from "@/config/booking";
import { business, contacts, telHref } from "@/config/business";
import { MAX_QUOTE_PHOTOS } from "@/lib/validation";

type Item = { q: string; a: React.ReactNode };

// Solo respuestas que ya sabemos (así funciona la web hoy). Sin horarios, plazos, garantías, precios ni marcas.
function items(): Item[] {
  return [
    { q: "¿Cómo solicito una hora?", a: <>Toca <strong>Agendar servicio</strong>, elige lo que necesitas, cuéntanos de tu auto (la patente es obligatoria) y escoge un día y una hora de las disponibles. Es una solicitud de hora.</> },
    { q: "¿La hora queda confirmada inmediatamente?", a: <>No. Tu solicitud queda <strong>pendiente</strong> hasta que H&amp;O la revise y te confirme. Hasta entonces, la hora no está garantizada.</> },
    { q: "¿Cómo solicito una cotización?", a: <>Toca <strong>Cotizar</strong>, cuéntanos qué necesitas, agrega fotos si puedes y deja tu nombre y teléfono. H&amp;O revisa la información y se pone en contacto contigo.</> },
    { q: "¿Puedo enviar fotos?", a: <>Sí. Puedes agregar hasta {MAX_QUOTE_PHOTOS} fotos por cotización, directo desde tu teléfono. Con fotos podemos orientarte mejor, pero también puedes cotizar sin ellas.</> },
    {
      q: "¿Cómo contacto directamente a H&O?",
      a: (
        <>
          Puedes llamar o escribir por WhatsApp a Diego o a Cristóbal:
          <ul className="mt-2">
            {contacts.map((c) => (
              <li key={c.id}>{c.name}: <a href={telHref(c)} className="inline-block py-2.5 font-semibold text-gold-light underline underline-offset-4">{c.phoneDisplay}</a></li>
            ))}
          </ul>
          <span className="mt-1 block">También estamos en Instagram: <a href={business.instagramUrl} target="_blank" rel="noopener noreferrer" className="inline-block py-2.5 font-semibold text-gold-light underline underline-offset-4">{business.instagram}</a>.</span>
        </>
      ),
    },
  ];
}

/** Las respuestas describen Agendar y Cotizar: solo se muestran cuando esas funciones están encendidas. */
export default function Faq() {
  if (!bookingEnabled || !quoteEnabled) return null; // las respuestas describen ambas funciones
  return (
    <section id="faq" aria-labelledby="faq-t" className="bg-navy-900 py-16 sm:py-24">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-[4fr_8fr] lg:gap-20">
        <Reveal className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="faq-t" className="font-display text-[2.15rem] font-extrabold leading-[1.05] tracking-tight sm:text-5xl">Preguntas frecuentes</h2>
        </Reveal>
        <div className="border-t border-gold/30">
          {items().map((it) => (
            <details key={it.q} className="group border-b border-gold/20">
              <summary className="flex min-h-[4.5rem] cursor-pointer items-center justify-between gap-4 py-4 text-xl font-semibold hover:text-gold-light sm:text-[1.4rem]">
                <span>{it.q}</span>
                <Plus size={28} weight="bold" className="faq-plus shrink-0 text-gold" aria-hidden="true" />
              </summary>
              <div className="max-w-[40rem] pb-6 text-xl leading-relaxed text-silver">{it.a}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
