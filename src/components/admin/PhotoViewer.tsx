"use client";

import { useEffect, useRef } from "react";
import { CaretLeft, CaretRight, X } from "@phosphor-icons/react";

/**
 * Visor de fotos a pantalla completa. Usa <dialog> nativo (foco atrapado, Escape cierra),
 * flechas del teclado y botones grandes. La foto permite pellizcar para ampliar en el teléfono.
 */
export default function PhotoViewer({ photos, index, onIndex, onClose, label }: { photos: string[]; index: number | null; onIndex: (i: number) => void; onClose: () => void; label: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = index !== null;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") onIndex(Math.min(photos.length - 1, (index ?? 0) + 1));
      if (e.key === "ArrowLeft") onIndex(Math.max(0, (index ?? 0) - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, index, photos.length, onIndex]);

  const i = index ?? 0;
  return (
    <dialog ref={ref} onClose={onClose} aria-label={label} className="m-0 h-[100dvh] max-h-none w-screen max-w-none overscroll-contain bg-navy-950 p-0 text-ivory backdrop:bg-navy-950">
      {open && (
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <p className="font-display text-xl font-bold" aria-live="polite">Foto {i + 1} de {photos.length}</p>
            <button type="button" onClick={onClose} aria-label="Cerrar fotos" className="press inline-flex min-h-14 items-center gap-2 rounded-md border border-gold/50 px-4 text-base font-bold"><X size={24} aria-hidden="true" /> Cerrar</button>
          </div>
          <div className="relative min-h-0 flex-1 overflow-auto [touch-action:pan-x_pan-y_pinch-zoom]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photos[i]} alt={`Foto ${i + 1} de ${photos.length}`} width={1280} height={960} className="mx-auto h-full w-full object-contain" />
          </div>
          {photos.length > 1 && (
            <div className="grid grid-cols-2 gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
              <button type="button" disabled={i === 0} onClick={() => onIndex(i - 1)} className="press inline-flex min-h-16 items-center justify-center gap-2 rounded-md border-2 border-gold/70 text-lg font-bold disabled:opacity-30"><CaretLeft size={24} aria-hidden="true" /> Anterior</button>
              <button type="button" disabled={i === photos.length - 1} onClick={() => onIndex(i + 1)} className="press inline-flex min-h-16 items-center justify-center gap-2 rounded-md border-2 border-gold/70 text-lg font-bold disabled:opacity-30">Siguiente <CaretRight size={24} aria-hidden="true" /></button>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
