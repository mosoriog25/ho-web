"use client";

import { useEffect, useRef } from "react";

// Un solo IntersectionObserver para toda la página (antes había uno por elemento).
let io: IntersectionObserver | null = null;
const targets = new WeakMap<Element, () => void>();

function observer() {
  if (!io) {
    io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          targets.get(e.target)?.();
          targets.delete(e.target);
          io?.unobserve(e.target);
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -6% 0px" },
    );
  }
  return io;
}

/** Aparece suavemente al entrar en pantalla (se reproduce una sola vez). Sin JS o sin observador: visible. */
export default function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      el.classList.add("is-visible");
      return;
    }
    targets.set(el, () => el.classList.add("is-visible"));
    observer().observe(el);
    return () => {
      targets.delete(el);
      io?.unobserve(el);
    };
  }, []);

  return (
    <div ref={ref} className={`reveal ${className}`} style={delay ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </div>
  );
}
