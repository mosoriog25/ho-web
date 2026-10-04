type Tone = "navy-950" | "navy-900" | "navy-800";

/** Corte diagonal con hilo dorado entre dos secciones. `from` es el color de la sección de arriba. */
export default function Diagonal({ from, to, flip = false }: { from: Tone; to: Tone; flip?: boolean }) {
  return <div aria-hidden="true" className={`diag ${flip ? "flip" : ""}`} style={{ "--a": `var(--color-${from})`, "--b": `var(--color-${to})` } as React.CSSProperties} />;
}
