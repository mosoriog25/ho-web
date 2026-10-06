"use client";

export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex flex-col gap-4 py-6">
      <h1 className="font-display text-[2rem] font-extrabold leading-tight">Algo salió mal</h1>
      <p className="text-xl text-graphite">No pudimos mostrar esta pantalla. Toca el botón para intentarlo de nuevo.</p>
      <button type="button" onClick={reset} className="press inline-flex min-h-16 w-full items-center justify-center rounded-lg bg-orange px-5 text-lg font-bold text-carbon hover:bg-[#ff6236]">Intentar de nuevo</button>
    </div>
  );
}
