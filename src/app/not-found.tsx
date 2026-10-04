import Link from "next/link";
import FlowShell from "@/components/booking/FlowShell";
import ContactChooser from "@/components/ContactChooser";
import { primaryBtn } from "@/components/booking/ui";

export const metadata = { title: "Página no encontrada | H&O Servicio Automotriz", robots: { index: false } };

export default function NotFound() {
  return (
    <FlowShell>
      <h1 className="font-display text-[2rem] font-bold leading-[1.1] sm:text-4xl">No encontramos esa página</h1>
      <p className="mt-4 text-xl text-silver">Puede que el enlace esté mal escrito o que ya no exista. Vuelve al inicio o escríbenos y te ayudamos.</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/" className={`${primaryBtn} sm:w-auto`}>Ir al inicio</Link>
        <ContactChooser kind="whatsapp" className="press inline-flex min-h-16 items-center justify-center rounded-md border-2 border-gold/80 px-6 text-base font-bold hover:bg-gold hover:text-navy-950">Escribir por WhatsApp</ContactChooser>
      </div>
    </FlowShell>
  );
}
