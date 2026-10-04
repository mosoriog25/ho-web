import Reveal from "./Reveal";
import { googleReviewsUrl, reviews } from "@/config/reviews";

/** Sin reseñas reales no se muestra nada (no hay testimonios de relleno). */
export default function Reviews() {
  if (reviews.length === 0) return null;
  return (
    <section aria-labelledby="resenas" className="bg-navy-950 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal><h2 id="resenas" className="font-display text-[2rem] font-bold leading-[1.1] sm:text-4xl">Lo que dicen nuestros clientes</h2></Reveal>
        <ul className="mt-10 grid gap-8 lg:grid-cols-3">
          {reviews.map((r) => (
            <li key={r.quote}>
              <figure className="border-l-2 border-gold pl-5">
                <blockquote className="text-xl leading-relaxed">“{r.quote}”</blockquote>
                <figcaption className="mt-3 text-base text-silver">{r.author}{r.source ? `, ${r.source}` : ""}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
        {googleReviewsUrl && <a href={googleReviewsUrl} target="_blank" rel="noopener noreferrer" className="mt-8 inline-flex min-h-12 items-center text-lg font-semibold text-gold-light underline underline-offset-4">Ver más reseñas en Google</a>}
      </div>
    </section>
  );
}
