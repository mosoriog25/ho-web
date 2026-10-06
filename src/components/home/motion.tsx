"use client";

import { useRef } from "react";
import { LazyMotion, MotionConfig, domAnimation, m, useInView, useReducedMotion } from "motion/react";

/** Curva de salida fuerte (la de las skills de motion): arranca rápido y se asienta. */
export const EASE = [0.23, 1, 0.32, 1] as const;

/** Un solo proveedor para toda la home: carga solo las funciones de animación necesarias y respeta "reducir movimiento". */
export function HomeMotion({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}

/** Aparece al entrar en pantalla (una sola vez): leve desplazamiento + opacidad, rápido. */
export function Reveal({ children, className, delay = 0, y = 14 }: { children: React.ReactNode; className?: string; delay?: number; y?: number }) {
  return (
    <m.div
      data-reveal
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.5, ease: EASE, delay }}
    >
      {children}
    </m.div>
  );
}

const hidden = {
  bottom: "inset(0 0 100% 0)",
  top: "inset(100% 0 0 0)",
  left: "inset(0 100% 0 0)",
  right: "inset(0 0 0 100%)",
} as const;

/** Revelado de imagen con máscara (clip-path) al entrar en pantalla. Con "reducir movimiento" aparece sin animar (mismo estado inicial en servidor y cliente). */
export function ImageReveal({ children, className, from = "bottom", delay = 0 }: { children: React.ReactNode; className?: string; from?: keyof typeof hidden; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <m.div
      data-reveal
      className={className}
      initial={{ clipPath: hidden[from] }}
      whileInView={{ clipPath: "inset(0 0 0 0)" }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={reduce ? { duration: 0 } : { duration: 0.7, ease: EASE, delay }}
    >
      {children}
    </m.div>
  );
}

/** Titular por líneas: cada línea sube desde una máscara, con escalonado corto. Con inView espera a que el contenedor entre en pantalla. */
export function Lines({ lines, className, lineClassName, delay = 0, inView = false }: { lines: React.ReactNode[]; className?: string; lineClassName?: (i: number) => string; delay?: number; inView?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  // Se observa el contenedor (no la línea): una línea desplazada dentro de su máscara queda recortada y nunca "intersecta".
  const seen = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const show = inView ? seen : true;
  return (
    <span ref={ref} className={className}>
      {lines.map((line, i) => (
        <span key={i} className="block overflow-hidden pb-[0.06em] -mb-[0.06em]">
          <m.span data-line className={`block ${lineClassName?.(i) ?? ""}`} initial={{ y: "108%" }} animate={{ y: show ? 0 : "108%" }} transition={{ duration: 0.6, ease: EASE, delay: delay + i * 0.07 }}>
            {line}
          </m.span>
        </span>
      ))}
    </span>
  );
}
