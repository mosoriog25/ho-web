"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type FlowStep = 1 | 2 | 3 | 4 | "done";
const valid = (s: unknown): s is 1 | 2 | 3 | 4 => s === 1 || s === 2 || s === 3 || s === 4;

/**
 * Pasos de un flujo sincronizados con el historial del navegador.
 * El botón "Atrás" del teléfono vuelve al paso anterior; "Adelante" regresa. Los datos del
 * formulario viven en el componente, así que no se pierden al ir y volver.
 * `initial` permite entrar directo a un paso (por ejemplo, con el servicio ya elegido).
 */
export function useStepHistory(initial: 1 | 2 | 3 | 4) {
  const [step, setStep] = useState<FlowStep>(initial);
  const stack = useRef<FlowStep[]>([initial]);

  useEffect(() => {
    window.history.replaceState({ ...(window.history.state ?? {}), hoStep: initial, hoIdx: 0 }, "");
    const onPop = (e: PopStateEvent) => {
      const s = valid(e.state?.hoStep) ? e.state.hoStep : initial;
      const idx = typeof e.state?.hoIdx === "number" ? e.state.hoIdx : 0;
      if (stack.current[idx] === s) stack.current.length = idx + 1;
      else stack.current = [s];
      setStep(s);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [initial]);

  /** Avanza (o salta) a un paso y deja una entrada nueva en el historial. */
  const push = useCallback((s: 1 | 2 | 3 | 4) => {
    stack.current.push(s);
    window.history.pushState({ hoStep: s, hoIdx: stack.current.length - 1 }, "");
    setStep(s);
  }, []);

  /** "Volver": usa el historial si el paso anterior es el que se espera; si no, navega ahi. */
  const back = useCallback(
    (prev: 1 | 2 | 3 | 4) => {
      if (stack.current.length > 1 && stack.current[stack.current.length - 2] === prev) window.history.back();
      else push(prev);
    },
    [push],
  );

  /** Fin del flujo: reemplaza la entrada para que "Atrás" no permita reenviar. */
  const finish = useCallback(() => {
    window.history.replaceState({ ...(window.history.state ?? {}), hoStep: "done" }, "");
    stack.current = ["done"];
    setStep("done");
  }, []);

  return { step, push, back, finish };
}
