import Link from "next/link";
import { X } from "@phosphor-icons/react/dist/ssr";
import Logo from "../Logo";
import { hoMode } from "@/config/booking";

export default function FlowShell({ children, demoNote }: { children: React.ReactNode; demoNote?: string }) {
  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-navy-950">
      {/* Línea diagonal dorada de la marca, muy sutil */}
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 top-0 hidden h-full w-48 origin-top -skew-x-[28deg] border-l border-gold/15 md:block" />
      <header className="border-b border-gold/20">
        <div className="mx-auto flex h-[4.25rem] max-w-3xl items-center justify-between px-5 sm:px-8">
          <Link href="/" aria-label="H&O Servicio Automotriz, volver al inicio">
            <Logo className="h-11 w-auto" />
          </Link>
          <Link href="/" className="press inline-flex min-h-12 items-center gap-2 rounded-md px-3 text-base font-semibold text-silver hover:text-gold-light">
            <X size={22} aria-hidden="true" /> Salir
          </Link>
        </div>
      </header>
      {hoMode === "demo" && (
        <p role="note" className="border-b border-gold/30 bg-gold/10 px-5 py-2.5 text-center text-sm font-semibold text-gold-light">
          {demoNote ?? "MODO DEMO: las solicitudes se guardan solo en este navegador y no llegan a H&O. Los horarios son de prueba."}
        </p>
      )}
      <main className="mx-auto max-w-3xl px-5 pb-10 pt-8 sm:px-8 sm:pt-12">{children}</main>
    </div>
  );
}
