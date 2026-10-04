"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";

type Img = { src: string; alt: string; width: number; height: number };

/**
 * Comparador ANTES / DESPUÉS.
 *  - Se arrastra con el dedo o el mouse (y se puede tocar en cualquier punto).
 *  - Con teclado: el control es un "slider" (flechas, Inicio y Fin).
 *  - La posición vive en una variable CSS: no re-renderiza React mientras se arrastra.
 *  - touch-action: pan-y, así el scroll vertical de la página sigue funcionando.
 */
export default function BeforeAfter({ before, after, label, priority = false }: { before: Img; after: Img; label: string; priority?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const pos = useRef(50);
  const dragging = useRef(false);
  const raf = useRef(0);
  const stopped = useRef(false); // el usuario ya tomó el control: se cancela la pista animada

  const stopHint = useCallback(() => {
    stopped.current = true;
    cancelAnimationFrame(raf.current);
  }, []);

  const apply = useCallback((p: number) => {
    const v = Math.min(100, Math.max(0, p));
    pos.current = v;
    wrap.current?.style.setProperty("--pos", `${v}%`);
    const k = knob.current;
    if (k) {
      k.setAttribute("aria-valuenow", String(Math.round(v)));
      k.setAttribute("aria-valuetext", v < 34 ? "Se ve sobre todo el después" : v > 66 ? "Se ve sobre todo el antes" : "Mitad antes, mitad después");
    }
  }, []);

  const fromPointer = (clientX: number) => {
    const r = wrap.current?.getBoundingClientRect();
    if (r) apply(((clientX - r.left) / r.width) * 100);
  };

  // Pista de que se puede arrastrar: un pequeño vaivén la primera vez que aparece (se omite con "reducir movimiento").
  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (t: number) => {
        if (dragging.current || stopped.current) return;
        const k = Math.min(1, (t - t0) / 1400);
        apply(50 - Math.sin(k * Math.PI * 2) * 16 * (1 - k * 0.3));
        if (k < 1) raf.current = requestAnimationFrame(step);
        else apply(50);
      };
      raf.current = requestAnimationFrame(step);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf.current);
    };
  }, [apply]);

  return (
    <div>
      <div
        ref={wrap}
        className="relative aspect-[5/4] w-full select-none overflow-hidden rounded-md border border-gold/40 bg-navy-900 [--pos:50%] [touch-action:pan-y] lg:aspect-[16/10]"
        onPointerDown={(e) => {
          dragging.current = true;
          stopHint();
          e.currentTarget.setPointerCapture(e.pointerId);
          fromPointer(e.clientX);
          knob.current?.focus({ preventScroll: true });
        }}
        onPointerMove={(e) => dragging.current && fromPointer(e.clientX)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        <Image src={after.src} alt={after.alt} width={after.width} height={after.height} sizes="(min-width:1024px) 60vw, 100vw" priority={priority} draggable={false} className="pointer-events-none absolute inset-0 size-full object-cover" />
        <Image src={before.src} alt={before.alt} width={before.width} height={before.height} sizes="(min-width:1024px) 60vw, 100vw" priority={priority} draggable={false} className="pointer-events-none absolute inset-0 size-full object-cover [clip-path:inset(0_calc(100%-var(--pos))_0_0)]" />

        <div className="pointer-events-none absolute inset-y-0 left-[var(--pos)] w-0">
          <div className="absolute inset-y-0 -left-px w-0.5 bg-gold shadow-[0_0_0_1px_rgb(2_11_18/0.5)]" />
          <div
            ref={knob}
            role="slider"
            tabIndex={0}
            aria-label={`Comparar antes y después: ${label}`}
            aria-orientation="horizontal"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={50}
            aria-valuetext="Mitad antes, mitad después"
            onFocus={stopHint}
            onKeyDown={(e) => {
              stopHint();
              const big = e.shiftKey ? 20 : 5;
              if (e.key === "ArrowLeft" || e.key === "ArrowDown") apply(pos.current - big);
              else if (e.key === "ArrowRight" || e.key === "ArrowUp") apply(pos.current + big);
              else if (e.key === "Home") apply(0);
              else if (e.key === "End") apply(100);
              else return;
              e.preventDefault();
            }}
            className="pointer-events-auto absolute left-0 top-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center gap-0.5 rounded-full border-2 border-gold bg-navy-950/90 text-gold-light shadow-lg shadow-black/50"
          >
            <CaretLeft size={20} weight="bold" aria-hidden="true" />
            <CaretRight size={20} weight="bold" aria-hidden="true" />
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-lg font-bold uppercase tracking-[0.16em]" aria-hidden="true">
        <span>Antes</span>
        <span className="hidden text-sm font-semibold normal-case tracking-normal text-silver sm:inline">Desliza para comparar</span>
        <span className="text-gold-light">Después</span>
      </div>
      <p className="mt-1 text-center text-base text-silver sm:hidden" aria-hidden="true">Desliza para comparar</p>
    </div>
  );
}
