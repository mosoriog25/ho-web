import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import FlowShell from "@/components/booking/FlowShell";
import BookingFlow from "@/components/booking/BookingFlow";
import ContactChooser from "@/components/ContactChooser";
import { primaryBtn } from "@/components/booking/ui";
import { bookingEnabled } from "@/config/booking";

export const metadata: Metadata = {
  title: "Pedir hora | H&O Servicio Automotriz",
  description: "Solicita una hora para tu auto en H&O Servicio Automotriz.",
  robots: { index: false, follow: false }, // sin indexar hasta terminar la V1
};

export default function AgendarPage() {
  return (
    <FlowShell>
      {bookingEnabled ? (
        <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-ivory/5 motion-reduce:animate-none" aria-busy="true" aria-label="Cargando…" />}>
          <BookingFlow />
        </Suspense>
      ) : (
        <div>
          <h1 className="font-display text-[2rem] font-bold leading-[1.1] sm:text-4xl">Pronto podrás pedir tu hora aquí</h1>
          <p className="mt-4 text-xl text-silver">Mientras tanto, escríbenos o llámanos y te ayudamos.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ContactChooser kind="whatsapp" className={`${primaryBtn} sm:w-auto`}>WhatsApp</ContactChooser>
            <ContactChooser kind="call" className="press inline-flex min-h-16 items-center justify-center rounded-md border-2 border-gold/80 px-6 text-base font-bold hover:bg-gold hover:text-navy-950">Llamar</ContactChooser>
          </div>
          <Link href="/" className="mt-6 inline-block text-lg font-semibold text-gold-light underline underline-offset-4">Volver al inicio</Link>
        </div>
      )}
    </FlowShell>
  );
}
