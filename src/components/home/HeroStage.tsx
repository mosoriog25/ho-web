"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { EASE } from "./motion";
import { DepthLayer, PointerScene } from "./depth";
import { photos, type Photo } from "@/config/work";

type Side = "left" | "right" | "top" | "bottom";
type Spot = { id: string; n: string; name: string; text: string; x: number; y: number; sx: number; sy: number; side: Side; thumb: Photo; ring: number };

// La SUV (render, 1769x1028) se coloca sobre el fondo, sin tarjeta, y sobresale un poco del contenedor.
// Los puntos se definen sobre la imagen (sx, sy en %) y aquí se convierten a % del contenedor (relación 5:4).
const CAR = { left: -8, width: 116, top: 5, ratio: 1769 / 1028 };
const CAR_H = (CAR.width / CAR.ratio) / 0.8; // alto de la SUV en % del alto del contenedor
const at = (sx: number, sy: number) => ({ x: CAR.left + (CAR.width * sx) / 100, y: CAR.top + (CAR_H * sy) / 100 });

// Un auto real, cinco necesidades. Los puntos marcan zonas de la foto y cada uno abre una frase y un trabajo real de ese servicio.
const SPOTS: Spot[] = [
  { id: "vidrios", n: "05", name: "Vidrios", text: "Parabrisas, ventanas y espejos.", ...at(42.4, 20), sx: 42.4, sy: 20, side: "right", thumb: photos.vidrios, ring: 64 },
  { id: "mecanica", n: "01", name: "Mecánica", text: "Mantención, frenos, suspensión y reparaciones.", ...at(34.5, 34.6), sx: 34.5, sy: 34.6, side: "right", thumb: photos.mantencion, ring: 64 },
  { id: "electricidad", n: "04", name: "Electricidad", text: "Focos, luces e instalaciones eléctricas.", ...at(47.5, 44.8), sx: 47.5, sy: 44.8, side: "right", thumb: photos.honda, ring: 54 },
  { id: "carroceria", n: "03", name: "Carrocería y pintura", text: "Reparación de golpes y pintura.", ...at(72.4, 42.4), sx: 72.4, sy: 42.4, side: "left", thumb: photos.tahoe, ring: 60 },
  { id: "revision", n: "02", name: "Revisión técnica", text: "Hacemos el trámite y el traslado. Tú no haces la fila.", ...at(27.7, 64.3), sx: 27.7, sy: 64.3, side: "top", thumb: photos.pov, ring: 60 },
];

const sideClass: Record<Side, string> = {
  right: "translate-x-5 -translate-y-1/2",
  left: "-translate-x-[calc(100%+1.25rem)] -translate-y-1/2",
  top: "-translate-x-1/2 -translate-y-[calc(100%+1.25rem)]",
  bottom: "-translate-x-1/2 translate-y-5",
};
// La tarjeta nace desde el punto: escala desde el borde que toca al punto y llega deslizándose un poco desde ahí.
const origin: Record<Side, { transformOrigin: string; x: number; y: number }> = {
  right: { transformOrigin: "0% 50%", x: -10, y: 0 },
  left: { transformOrigin: "100% 50%", x: 10, y: 0 },
  top: { transformOrigin: "50% 100%", x: 0, y: 10 },
  bottom: { transformOrigin: "50% 0%", x: 0, y: -10 },
};

function Card({ s, className = "" }: { s: Spot; className?: string }) {
  return (
    <div className={`flex w-full items-center gap-3 rounded-[10px] border border-mist bg-white p-2.5 pr-4 ${className}`}>
      <span className="relative block h-[3.75rem] w-[5rem] shrink-0 overflow-hidden rounded-[6px] bg-mist">
        <m.span className="absolute inset-0 block" initial={{ scale: 1.25 }} animate={{ scale: 1 }} transition={{ duration: 0.6, ease: EASE }}>
          <Image src={s.thumb.src} alt="" fill sizes="80px" className="object-cover" />
        </m.span>
      </span>
      <span className="min-w-0">
        <span className="flex items-baseline gap-2 text-[13px] font-bold leading-tight text-carbon">
          <span className="text-[11px] text-graphite">{s.n}</span>
          {s.name}
        </span>
        <span className="mt-0.5 block text-[12.5px] leading-snug text-graphite">{s.text}</span>
      </span>
    </div>
  );
}

/**
 * Escenario del hero: foto real de un auto con cinco puntos. Estado inicial limpio (solo los puntos).
 * Escena con perspectiva y tres planos (foto al fondo, puntos en medio, detalle al frente) que se desplazan
 * unos píxeles según el cursor, con resorte. Al explorar un punto, la foto se acerca hacia esa zona.
 * En táctil no hay parallax: el toque en un punto enfoca la foto y abre la información.
 */
export default function HeroStage() {
  const [active, setActive] = useState<string | null>(null);
  // Cómo se abrió la tarjeta: el foco y el pase del ratón solo abren; un clic en un punto abierto por clic lo cierra.
  const openedBy = useRef<"hover" | "focus" | "click">("hover");
  // El origen del acercamiento se queda en el último punto explorado para que el regreso sea suave y no salte.
  const [focus, setFocus] = useState<Spot>(SPOTS[1]);
  const open = (id: string, by: "hover" | "focus" | "click") => { openedBy.current = by; setActive(id); setFocus(SPOTS.find((s) => s.id === id) ?? SPOTS[1]); };
  const current = SPOTS.find((s) => s.id === active) ?? null;

  return (
    <div className="-mx-5 overflow-x-clip px-5 sm:-mx-8 sm:px-8 lg:mx-0 lg:overflow-x-visible lg:px-0">
      <PointerScene className="relative">
        {/* plano de fondo: la SUV, directamente sobre el fondo de la web (sin tarjeta) */}
        <DepthLayer depth={5} rotate={1.8} scroll={22}>
          <div className="relative aspect-[5/4] w-full">
            <m.div
              className="absolute"
              style={{ left: `${CAR.left}%`, width: `${CAR.width}%`, top: `${CAR.top}%`, transformOrigin: `${focus.sx}% ${focus.sy}%` }}
              initial={{ opacity: 0, y: 14, scale: 1.04 }}
              animate={{ opacity: 1, y: 0, scale: current ? 1.04 : 1 }}
              transition={{ type: "spring", stiffness: 80, damping: 18, mass: 0.8, opacity: { duration: 0.5, ease: EASE } }}
            >
              <Image src="/images/ho/hero/suv-ho.webp" alt="Modelo 3D referencial de una SUV, con puntos que muestran los servicios de H&O" width={1769} height={1028} priority sizes="(min-width:1024px) 50vw, 100vw" className="pointer-events-none h-auto w-full select-none" draggable={false} />
            </m.div>
          </div>
        </DepthLayer>

        {/* plano de frente: foto de detalle superpuesta */}
        <DepthLayer depth={12} scroll={-18} className="absolute -bottom-5 -right-2 hidden w-[26%] sm:block lg:-right-6">
          <m.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE, delay: 0.5 }}
            className="overflow-hidden rounded-[16px] border-[5px] border-warm bg-mist shadow-[0_24px_36px_-20px_rgb(17_19_21/0.5)]"
          >
            <div className="relative aspect-[4/5]">
              <Image src={photos.suspension.src} alt={photos.suspension.alt} fill sizes="200px" className="object-cover" />
            </div>
          </m.div>
        </DepthLayer>

        {/* plano medio: puntos y tarjetas */}
        <DepthLayer depth={9} scroll={8} className="pointer-events-none absolute inset-0">
          {SPOTS.map((s, i) => {
            const on = active === s.id;
            const dim = active !== null && !on;
            const o = origin[s.side];
            return (
              <div key={s.id} className="absolute" style={{ left: `${s.x}%`, top: `${s.y}%` }}>
                <m.button
                  type="button"
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  whileTap={{ scale: 0.9 }}
                  transition={{ duration: 0.3, ease: EASE, delay: 0.7 + i * 0.06 }}
                  aria-label={`${s.n} ${s.name}: ${s.text}`}
                  aria-pressed={on}
                  // Solo el ratón abre al pasar: en táctil el navegador emula mouseenter + click y el toque abriría y cerraría a la vez.
                  onPointerEnter={(e) => e.pointerType === "mouse" && open(s.id, "hover")}
                  onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
                  onFocus={() => active !== s.id && open(s.id, "focus")}
                  onBlur={() => setActive(null)}
                  onClick={() => (on && openedBy.current === "click" ? setActive(null) : open(s.id, "click"))}
                  className="group pointer-events-auto absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full"
                >
                  {/* zona resaltada */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute rounded-full border-[1.5px] border-orange bg-orange/10 transition-[transform,opacity] duration-200 ease-ho ${on ? "scale-100 opacity-100" : "scale-75 opacity-0"}`}
                    style={{ width: s.ring, height: s.ring }}
                  />
                  <span aria-hidden="true" className={`grid place-items-center transition-opacity duration-200 ease-ho ${dim ? "opacity-45" : "opacity-100"}`}>
                    <span className="ho-ping absolute size-3.5 rounded-full bg-orange" />
                    <span className={`relative block rounded-full border-[3px] border-white bg-orange shadow-[0_2px_6px_rgb(17_19_21/0.3),0_0_0_1px_rgb(17_19_21/0.18)] transition-transform duration-200 ease-ho ${on ? "size-[18px] scale-110" : "size-4 group-hover:scale-110"}`} />
                  </span>
                </m.button>

                {/* tarjeta (escritorio): nace desde el punto */}
                <AnimatePresence>
                  {on && (
                    <m.div
                      key="card"
                      initial={{ opacity: 0, scale: 0.88, x: o.x, y: o.y }}
                      animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12 } }}
                      transition={{ type: "spring", stiffness: 420, damping: 30, opacity: { duration: 0.14 } }}
                      style={{ transformOrigin: o.transformOrigin }}
                      className={`pointer-events-none absolute z-10 hidden w-[17.5rem] md:block ${sideClass[s.side]}`}
                    >
                      <Card s={s} className="shadow-[0_22px_40px_-18px_rgb(17_19_21/0.4)]" />
                    </m.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </DepthLayer>
      </PointerScene>

      {/* móvil: el mismo contenido debajo de la foto */}
      <div className="mt-4 md:hidden" aria-live="polite">
        <div className="min-h-[4.75rem]">
          {current ? (
            <m.div key={current.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: EASE }}>
              <Card s={current} />
            </m.div>
          ) : (
            <p className="py-3 text-[13px] text-graphite/70">Modelo referencial. Toca los puntos.</p>
          )}
        </div>
      </div>
      <p className="mt-5 hidden text-[12px] text-graphite/70 md:block">Modelo referencial. Pasa el cursor por los puntos.</p>
    </div>
  );
}
