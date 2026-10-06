"use client";

import { createContext, useContext, useRef, useSyncExternalStore } from "react";
import { m, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";

/** Resorte de las capas: asienta sin rebote visible, así el movimiento tiene inercia y no es lineal. */
const LAYER_SPRING = { stiffness: 110, damping: 20, mass: 0.6 };

function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Puntero fino (ratón) y sin "reducir movimiento". En táctil no se simula ningún cursor. */
export function useFinePointer() {
  const reduce = useReducedMotion();
  const fine = useMedia("(hover: hover) and (pointer: fine)");
  return fine && !reduce;
}

/** Pantalla ancha: la profundidad por scroll se limita a la composición de escritorio. */
export function useWide() {
  return useMedia("(min-width: 1024px)");
}

type Ctx = { x: MotionValue<number>; y: MotionValue<number> };
const PointerCtx = createContext<Ctx | null>(null);

/**
 * Escena con perspectiva. Entrega la posición del ratón (-1 a 1, suavizada con resorte) a sus capas.
 * Solo reacciona al ratón: con dedo, lápiz o "reducir movimiento" las capas quedan quietas.
 */
export function PointerScene({ children, className }: { children: React.ReactNode; className?: string }) {
  const fine = useFinePointer();
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const x = useSpring(rx, LAYER_SPRING);
  const y = useSpring(ry, LAYER_SPRING);
  const ref = useRef<HTMLDivElement>(null);

  const move = (e: React.PointerEvent) => {
    if (!fine || e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    rx.set(Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)));
    ry.set(Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)));
  };
  const leave = () => {
    rx.set(0);
    ry.set(0);
  };

  return (
    <PointerCtx.Provider value={{ x, y }}>
      <div ref={ref} onPointerMove={move} onPointerLeave={leave} className={className} style={{ perspective: 1100 }}>
        {children}
      </div>
    </PointerCtx.Provider>
  );
}

/**
 * Una capa de la escena.
 *  depth: píxeles máximos de desplazamiento con el ratón (4 a 16 es lo razonable).
 *  rotate: grados máximos de inclinación (1 a 1.5).
 *  scroll: píxeles que la capa se desplaza al bajar los primeros 800 px (profundidad por scroll).
 */
export function DepthLayer({ children, depth = 0, rotate = 0, scroll = 0, className, style }: { children: React.ReactNode; depth?: number; rotate?: number; scroll?: number; className?: string; style?: React.CSSProperties }) {
  const ctx = useContext(PointerCtx);
  const reduce = useReducedMotion();
  const zero = useMotionValue(0);
  const px = ctx?.x ?? zero;
  const py = ctx?.y ?? zero;
  const { scrollY } = useScroll();
  const sy = useTransform(scrollY, [0, 800], [0, reduce ? 0 : scroll]);
  const x = useTransform(px, (v) => v * depth);
  const y = useTransform([py, sy], ([a, b]: number[]) => a * depth * 0.7 + b);
  const rotateY = useTransform(px, (v) => v * rotate);
  const rotateX = useTransform(py, (v) => -v * rotate * 0.7);
  return (
    <m.div className={className} style={{ ...style, x, y, rotateX, rotateY }}>
      {children}
    </m.div>
  );
}

/**
 * Plano que se desplaza a otra velocidad que el resto mientras su sección cruza la pantalla (scroll normal, sin secuestrarlo).
 * Solo en escritorio y sin "reducir movimiento".
 */
export function useScrollDepth(target: React.RefObject<HTMLElement | null>, speed: number, zoom = 0) {
  const reduce = useReducedMotion();
  const wide = useWide();
  const { scrollYProgress } = useScroll({ target, offset: ["start end", "end start"] });
  const amt = reduce || !wide ? 0 : speed;
  const y = useTransform(scrollYProgress, [0, 1], [amt, -amt]);
  const scale = useTransform(scrollYProgress, [0, 0.55, 1], [reduce ? 1 : 1 + zoom, 1, 1]);
  return { y, scale };
}
