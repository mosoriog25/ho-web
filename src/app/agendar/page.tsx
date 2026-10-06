import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import FlowShell from "@/components/booking/FlowShell";
import BookingFlow from "@/components/booking/BookingFlow";
import ContactChooser from "@/components/ContactChooser";
import { outlineBtn, primaryBtn, stepTitle, textLink } from "@/components/home/flow-ui";
import { bookingEnabled } from "@/config/booking";

export const metadata: Metadata = {
  description: "Solicita una hora para tu auto en H&O Motors.",
  robots: { index: false, follow: false }, // sin indexar hasta terminar la V1
};

export default function AgendarPage() {
  return (
    <FlowShell>
      {bookingEnabled ? (
        <Suspense fallback={<div className="h-96 animate-pulse rounded-[12px] bg-mist motion-reduce:animate-none" aria-busy="true" aria-label="Cargando…" />}>
          <BookingFlow />
        </Suspense>
      ) : (
        <div>
          <h1 className={stepTitle}>Pronto podrás pedir tu hora aquí</h1>
          <p className="mt-4 text-xl text-graphite">Mientras tanto, escríbenos o llámanos y te ayudamos.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ContactChooser kind="whatsapp" className={`${primaryBtn} sm:w-auto`}>WhatsApp</ContactChooser>
            <ContactChooser kind="call" className={`${outlineBtn} !min-h-14`}>Llamar</ContactChooser>
          </div>
          <Link href="/" className={`mt-6 ${textLink}`}>Volver al inicio</Link>
        </div>
      )}
    </FlowShell>
  );
}
