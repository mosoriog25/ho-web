"use client";

import ContactChooser from "@/components/ContactChooser";
import BrandLogo from "@/components/home/BrandLogo";
import { outlineBtn, primaryBtn, stepTitle } from "@/components/home/flow-ui";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="ho-site grid min-h-[100dvh] place-items-center bg-warm px-6 text-carbon">
      <div className="max-w-md">
        <BrandLogo variant="carbon" className="h-10 w-auto" />
        <h1 className={`${stepTitle} !mt-8`}>Algo salió mal</h1>
        <p className="mt-4 text-xl text-graphite">No pudimos mostrar esta página. Inténtalo de nuevo; si sigue igual, llámanos o escríbenos.</p>
        <div className="mt-8 flex flex-col gap-3">
          <button type="button" onClick={reset} className={primaryBtn}>Intentar de nuevo</button>
          <div className="grid grid-cols-2 gap-3">
            <ContactChooser kind="call" className={`${outlineBtn} !min-h-14`}>Llamar</ContactChooser>
            <ContactChooser kind="whatsapp" className={`${outlineBtn} !min-h-14`}>WhatsApp</ContactChooser>
          </div>
        </div>
      </div>
    </div>
  );
}
