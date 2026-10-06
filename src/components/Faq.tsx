import { Plus } from "@phosphor-icons/react/dist/ssr";
import { Reveal } from "./home/motion";
import { container, h2 } from "./home/ui";
import { bookingEnabled, quoteEnabled } from "@/config/booking";
import { business, contacts, telHref } from "@/config/business";
import { MAX_QUOTE_PHOTOS } from "@/lib/validation";

type Item = { q: string; a: React.ReactNode };

const a = "inline-block py-2 font-semibold text-carbon underline decoration-orange decoration-2 underline-offset-4";

// Solo respuestas que ya sabemos (así funciona la web hoy). Sin horarios, plazos, garantías, precios ni marcas.
function items(): Item[] {
  return [
    { q: "¿Cómo solicito una hora?", a: <>Toca <strong>Agendar hora</strong>, elige lo que necesitas, cuéntanos de tu auto (la patente es obligatoria) y escoge un día y una hora de las disponibles. Es una solicitud de hora.</> },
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
              <li key={c.id}>{c.name}: <a href={telHref(c)} className={a}>{c.phoneDisplay}</a></li>
            ))}
          </ul>
          <span className="mt-1 block">También estamos en Instagram: <a href={business.instagramUrl} target="_blank" rel="noopener noreferrer" className={a}>{business.instagram}</a>.</span>
        </>
      ),
    },
  ];
}

/** Las respuestas describen Agendar y Cotizar: solo se muestran cuando esas funciones están encendidas. */
export default function Faq() {
  if (!bookingEnabled || !quoteEnabled) return null; // las respuestas describen ambas funciones
  return (
    <section id="faq" aria-labelledby="faq-t" className="bg-white py-16 sm:py-24">
      <div className={`${container} grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16`}>
        <Reveal>
          <h2 id="faq-t" className={`${h2} text-[clamp(1.75rem,3.6vw,2.75rem)]`}>Preguntas frecuentes</h2>
        </Reveal>
        <Reveal delay={0.05} className="border-t border-carbon">
          {items().map((it) => (
            <details key={it.q} className="group border-b border-mist">
              <summary className="flex min-h-[4.25rem] cursor-pointer items-center justify-between gap-4 py-3 text-[1.0625rem] font-bold text-carbon transition-colors duration-200 ease-ho hover:text-graphite sm:text-[1.2rem]">
                <span>{it.q}</span>
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full border border-mist text-carbon transition-[background-color,border-color] duration-200 ease-ho group-open:border-orange group-open:bg-orange">
                  <Plus size={16} weight="bold" className="faq-plus" />
                </span>
              </summary>
              <div className="max-w-[40rem] pb-6 text-[15px] leading-relaxed text-graphite">{it.a}</div>
            </details>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
