import Link from "next/link";

/** Dos vistas de Cotizaciones: la lista de trabajo y el seguimiento (quién respondió y quién confirmó). */
export function QuotesNav({ current }: { current: "lista" | "seguimiento" }) {
  const item = (on: boolean) => `press flex min-h-11 flex-1 items-center justify-center rounded-full border px-2 text-center text-[0.9375rem] font-bold ${on ? "border-carbon bg-carbon text-white" : "border-[var(--glass-line)] bg-white text-carbon"}`;
  return (
    <nav aria-label="Vistas de cotizaciones" className="flex gap-2">
      <Link href="/admin/cotizaciones" aria-current={current === "lista" ? "page" : undefined} className={item(current === "lista")}>Por atender</Link>
      <Link href="/admin/cotizaciones/seguimiento" aria-current={current === "seguimiento" ? "page" : undefined} className={item(current === "seguimiento")}>Seguimiento</Link>
    </nav>
  );
}
