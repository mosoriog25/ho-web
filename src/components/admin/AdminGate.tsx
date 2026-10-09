"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import BrandLogo from "../home/BrandLogo";
import { Field, btnGhost as ghostBtn, btnPrimary as primaryBtn, inputCls as inputClass } from "./ui";

// Pantalla de acceso a H&O Admin (solo modo live). Se muestra en cualquier ruta /admin cuando no hay sesión de personal.
// Se entra con el PIN personal de 8 dígitos; el servidor (POST /api/admin/login) lo verifica y abre la sesión.
type Props = { access: "anon" | "denied" | "config" | "unavailable"; email?: string };

const PIN_LENGTH = 8;

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-root grid min-h-[100dvh] place-items-center bg-warm px-6 py-10 text-carbon">
      <main className="w-full max-w-md">
        <BrandLogo className="mx-auto h-20 w-auto" priority />
        <h1 className="mt-5 text-center font-display text-2xl font-extrabold">H&amp;O Admin</h1>
        {children}
      </main>
    </div>
  );
}

export default function AdminGate({ access, email: deniedEmail }: Props) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pinRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (access === "anon") pinRef.current?.focus();
  }, [access]);

  const signOut = async () => {
    setBusy(true);
    try {
      await createSupabaseBrowserClient().auth.signOut({ scope: "local" }); // solo este dispositivo
    } finally {
      router.refresh();
      setBusy(false);
    }
  };

  if (access === "config" || access === "unavailable") {
    return (
      <Frame>
        <p role="alert" className="mt-4 text-center text-lg text-graphite">
          {access === "config" ? "H&O Admin todavía no está configurado en este equipo." : "No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo."}
        </p>
        <button type="button" onClick={() => router.refresh()} className={`${primaryBtn} mt-6`}>Reintentar</button>
      </Frame>
    );
  }

  if (access === "denied") {
    return (
      <Frame>
        <h2 className="mt-6 text-center text-xl font-bold">Acceso denegado</h2>
        <p className="mt-2 text-center text-lg text-graphite">
          La cuenta <strong className="break-all text-carbon">{deniedEmail}</strong> no tiene permiso para entrar a H&amp;O Admin.
        </p>
        <button type="button" disabled={busy} onClick={signOut} className={`${primaryBtn} mt-6`}>Cerrar sesión</button>
        <p className="mt-4 text-center"><Link href="/" className="text-base font-semibold text-carbon underline decoration-orange decoration-2 underline-offset-4">Ir a la web de H&amp;O</Link></p>
      </Frame>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (pin.length !== PIN_LENGTH) return setError(`El PIN tiene ${PIN_LENGTH} dígitos.`);
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin }), cache: "no-store" });
      if (res.ok) {
        router.refresh(); // el servidor ve la sesión nueva y decide: Admin o Acceso denegado
        return;
      }
      const message = ((await res.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message;
      setError(message ?? "No pudimos validar el PIN. Inténtalo de nuevo.");
    } catch {
      setError("No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.");
    }
    setPin("");
    setBusy(false);
    pinRef.current?.focus();
  };

  return (
    <Frame>
      <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
        <p className="text-center text-lg text-graphite">Escribe tu PIN personal para entrar.</p>
        <Field id="admin-pin" label={`PIN de ${PIN_LENGTH} dígitos`} error={error}>
          <input
            ref={pinRef}
            id="admin-pin"
            name="pin"
            type={show ? "text" : "password"}
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={PIN_LENGTH}
            enterKeyHint="go"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, PIN_LENGTH))}
            aria-invalid={!!error}
            aria-describedby={error ? "admin-pin-error" : undefined}
            className={`${inputClass} text-center text-3xl font-bold tracking-[0.35em]`}
          />
        </Field>
        <button type="submit" disabled={busy || pin.length !== PIN_LENGTH} className={primaryBtn}>{busy ? "Entrando…" : "Entrar"}</button>
        <button type="button" onClick={() => setShow((v) => !v)} className={`${ghostBtn} self-center`} aria-pressed={show}>{show ? "Ocultar PIN" : "Mostrar PIN"}</button>
      </form>
    </Frame>
  );
}
