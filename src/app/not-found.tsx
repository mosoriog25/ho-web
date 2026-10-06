import Link from "next/link";
import FlowShell from "@/components/booking/FlowShell";
import ContactChooser from "@/components/ContactChooser";
import { outlineBtn, primaryBtn, stepTitle } from "@/components/home/flow-ui";

export const metadata = { title: "Página no encontrada | H&O Motors", robots: { index: false } };

export default function NotFound() {
  return (
    <FlowShell>
      <h1 className={stepTitle}>No encontramos esa página</h1>
      <p className="mt-4 text-xl text-graphite">Puede que el enlace esté mal escrito o que ya no exista. Vuelve al inicio o escríbenos y te ayudamos.</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/" className={`${primaryBtn} sm:w-auto`}>Ir al inicio</Link>
        <ContactChooser kind="whatsapp" className={`${outlineBtn} !min-h-16`}>Escribir por WhatsApp</ContactChooser>
      </div>
    </FlowShell>
  );
}
