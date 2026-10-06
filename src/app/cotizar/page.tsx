import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import FlowShell from "@/components/booking/FlowShell";
import QuoteFlow from "@/components/quote/QuoteFlow";
import ContactChooser from "@/components/ContactChooser";
import { outlineBtn, primaryBtn, stepTitle, textLink } from "@/components/home/flow-ui";
import { quoteEnabled } from "@/config/booking";

export const metadata: Metadata = {
  description: "Cuéntanos qué necesita tu auto y mándanos fotos. H&O revisa la información y se pone en contacto contigo.",
  robots: { index: false, follow: false }, // sin indexar hasta terminar la V1
};

export default function CotizarPage() {
  return (
    <FlowShell demoNote="MODO DEMO: tu cotización y tus fotos se guardan solo en este navegador y no llegan a H&O.">
      {quoteEnabled ? (
        <Suspense fallback={<div className="h-96 animate-pulse rounded-[12px] bg-mist motion-reduce:animate-none" aria-busy="true" aria-label="Cargando…" />}>
          <QuoteFlow />
        </Suspense>
      ) : (
        <div>
          <h1 className={stepTitle}>Pronto podrás cotizar aquí</h1>
          <p className="mt-4 text-xl text-graphite">Mientras tanto, escríbenos por WhatsApp y mándanos las fotos de tu auto.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ContactChooser kind="whatsapp" className={`${primaryBtn} sm:w-auto`}>Hablar por WhatsApp</ContactChooser>
            <ContactChooser kind="call" className={`${outlineBtn} !min-h-14`}>Llamar</ContactChooser>
          </div>
          <Link href="/" className={`mt-6 ${textLink}`}>Volver al inicio</Link>
        </div>
      )}
    </FlowShell>
  );
}
