import Link from "next/link";
import { X } from "@phosphor-icons/react/dist/ssr";
import BrandLogo from "../home/BrandLogo";
import { hoMode } from "@/config/booking";

/** Marco de /agendar y /cotizar: mismo sistema visual de la Home (claro, carbón y naranja como acento). */
export default function FlowShell({ children, demoNote }: { children: React.ReactNode; demoNote?: string }) {
  return (
    <div className="ho-site relative min-h-[100dvh] overflow-hidden bg-warm text-carbon">
      <header className="border-b border-mist bg-white">
        <div className="mx-auto flex h-[4.25rem] max-w-3xl items-center justify-between px-5 sm:px-8">
          <Link href="/" aria-label="H&O Motors, volver al inicio" className="rounded-[6px]">
            <BrandLogo variant="carbon" className="h-10 w-auto" priority />
          </Link>
          <Link href="/" className="press inline-flex min-h-12 items-center gap-2 rounded-[6px] px-3 text-[13px] font-bold uppercase tracking-[0.12em] text-graphite transition-colors duration-200 ease-ho hover:text-carbon">
            <X size={20} weight="bold" aria-hidden="true" /> Salir
          </Link>
        </div>
      </header>
      {hoMode === "demo" && (
        <p role="note" className="flex items-center justify-center gap-2.5 bg-carbon px-5 py-2.5 text-center text-[13px] font-semibold text-white">
          <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-orange" />
          {demoNote ?? "MODO DEMO: las solicitudes se guardan solo en este navegador y no llegan a H&O. Los horarios son de prueba."}
        </p>
      )}
      <main className="mx-auto max-w-3xl px-5 pb-10 pt-8 sm:px-8 sm:pt-12">{children}</main>
    </div>
  );
}
