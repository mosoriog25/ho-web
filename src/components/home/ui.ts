// Clases compartidas de la web pública (H&O Motors). Mantienen un solo sistema de botones, titulares y etiquetas.

export const container = "mx-auto w-full max-w-[88rem] px-5 sm:px-8";

/** Titular de sección: ancho, compacto, en mayúsculas. */
export const h2 = "stretch-wide font-display text-[clamp(2rem,5.2vw,3.75rem)] font-extrabold uppercase leading-[0.94] tracking-[-0.03em]";

/** Etiqueta pequeña con punto naranja. */
export const eyebrow = "flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.2em]";

const btn = "group inline-flex min-h-14 items-center justify-center gap-3 rounded-[6px] px-6 text-[13px] font-bold uppercase tracking-[0.12em] transition-[background-color,color,border-color,transform] duration-200 ease-ho active:scale-[0.97]";
/** CTA principal: único elemento naranja de una pantalla. */
export const btnPrimary = `${btn} bg-orange text-carbon hover:bg-[#ff6236]`;
/** CTA secundario sobre fondo claro. */
export const btnOutline = `${btn} border border-carbon text-carbon hover:bg-carbon hover:text-white`;
/** CTA secundario sobre fondo oscuro. */
export const btnOutlineLight = `${btn} border border-white/40 text-white hover:border-white hover:bg-white hover:text-carbon`;
