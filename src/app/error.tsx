"use client";

import ContactChooser from "@/components/ContactChooser";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="grid min-h-[100dvh] place-items-center bg-navy-950 px-6 text-ivory">
      <div className="max-w-md">
        <h1 className="font-display text-[2rem] font-bold leading-[1.1]">Algo salió mal</h1>
        <p className="mt-4 text-xl text-silver">No pudimos mostrar esta página. Inténtalo de nuevo; si sigue igual, llámanos o escríbenos.</p>
        <div className="mt-8 flex flex-col gap-3">
          <button type="button" onClick={reset} className="press inline-flex min-h-16 items-center justify-center rounded-md bg-gold px-6 text-base font-bold uppercase tracking-wider text-navy-950 hover:bg-gold-light">Intentar de nuevo</button>
          <div className="grid grid-cols-2 gap-3">
            <ContactChooser kind="call" className="press inline-flex min-h-14 items-center justify-center rounded-md border-2 border-gold/80 text-base font-bold hover:bg-gold hover:text-navy-950">Llamar</ContactChooser>
            <ContactChooser kind="whatsapp" className="press inline-flex min-h-14 items-center justify-center rounded-md border-2 border-gold/80 text-base font-bold hover:bg-gold hover:text-navy-950">WhatsApp</ContactChooser>
          </div>
        </div>
      </div>
    </div>
  );
}
