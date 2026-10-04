import type { Metadata } from "next";
import Link from "next/link";
import FlowShell from "@/components/booking/FlowShell";
import ContactChooser from "@/components/ContactChooser";
import { primaryBtn } from "@/components/booking/ui";

export const metadata: Metadata = {
  title: "Cotizar | H&O Servicio Automotriz",
  robots: { index: false, follow: false },
};

// Marcador de posición: el flujo real de cotización con fotos es la Fase D.
export default function CotizarPage() {
  return (
    <FlowShell>
      <h1 className="font-display text-[2rem] font-bold leading-[1.1] sm:text-4xl">Cotiza tu servicio</h1>
      <p className="mt-4 text-xl text-silver">Muy pronto podrás enviarnos fotos de tu auto desde aquí. Mientras tanto, escríbenos por WhatsApp y mándanos las fotos.</p>
      <div className="mt-8"><ContactChooser kind="whatsapp" className={`${primaryBtn} sm:w-auto`}>Hablar por WhatsApp</ContactChooser></div>
      <Link href="/" className="mt-6 inline-block text-lg font-semibold text-gold-light underline underline-offset-4">Volver al inicio</Link>
    </FlowShell>
  );
}
