"use client";

export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex flex-col gap-4 py-6">
      <h1 className="font-display text-[2rem] font-bold leading-tight">Algo salió mal</h1>
      <p className="text-xl text-silver">No pudimos mostrar esta pantalla. Toca el botón para intentarlo de nuevo.</p>
      <button type="button" onClick={reset} className="press inline-flex min-h-16 w-full items-center justify-center rounded-md bg-gold px-5 text-lg font-bold text-navy-950 hover:bg-gold-light">Intentar de nuevo</button>
    </div>
  );
}
