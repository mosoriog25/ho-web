"use client";

import { useState } from "react";
import BeforeAfter from "./BeforeAfter";

type Img = { src: string; alt: string; width: number; height: number };
type Pair = { id: string; title: string; work: string; before: Img; after: Img };

/** Elige entre los pares reales disponibles y muestra el comparador de cada uno. */
export default function PairShowcase({ pairs }: { pairs: Pair[] }) {
  const [i, setI] = useState(0);
  const p = pairs[i];
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-10">
      <BeforeAfter key={p.id} before={p.before} after={p.after} label={`${p.title}, ${p.work}`} priority={i === 0} />
      <div className="flex flex-col gap-5 lg:justify-center">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1" role="group" aria-label="Elegir auto">
          {pairs.map((x, n) => (
            <button key={x.id} type="button" aria-pressed={n === i} onClick={() => setI(n)} className={`press min-h-16 rounded-md border-2 px-3 text-lg font-bold ${n === i ? "border-gold bg-gold text-navy-950" : "border-gold/40 hover:border-gold"}`}>
              {x.title}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <p className="font-display text-2xl font-bold">{p.title}</p>
          <p className="mt-1 text-xl text-silver">{p.work}</p>
        </div>
      </div>
    </div>
  );
}
