"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import BrandLogo from "../home/BrandLogo";
import { Field, btnGhost as ghostBtn, btnPrimary as primaryBtn, inputCls as inputClass } from "./ui";
import { getRememberedAdminEmail, subscribeRememberedAdminEmail } from "@/lib/admin-memory";
import { isValidEmail } from "@/lib/validation";

// Pantalla de acceso a H&O Admin (solo modo live). Se muestra en cualquier ruta /admin cuando no hay sesión de personal.
type Props = { access: "anon" | "denied" | "config" | "unavailable"; email?: string };

const CODE_LENGTH = 6;
/**
 * Cómo se entra. "link": llega un enlace por correo (funciona con la plantilla por defecto de Supabase).
 * "code": llega un código de 6 dígitos; requiere {{ .Token }} en la plantilla "Magic link" de Supabase
 * (ver docs/SUPABASE_SETUP.md, sección 7). Para activarlo basta cambiar esta constante a "code".
 */
const AUTH_METHOD: "link" | "code" = "link";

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
  const linkFailed = useSearchParams().get("acceso") === "enlace"; // el enlace del correo falló o venció
  // Último correo con el que se entró en este equipo (solo el correo; ningún secreto). null = el usuario aún no lo cambió.
  const remembered = useSyncExternalStore(subscribeRememberedAdminEmail, getRememberedAdminEmail, () => "");
  const [typed, setTyped] = useState<string | null>(null);
  const email = typed ?? remembered;
  const emailRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<"email" | "code">("email");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step === "code") codeRef.current?.focus();
  }, [step]);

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

  const sendCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!isValidEmail(clean)) return setError("Revisa tu correo.");
    setBusy(true);
    setError("");
    const { error: err } = await createSupabaseBrowserClient().auth.signInWithOtp({
      email: clean,
      options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setBusy(false);
    const what = AUTH_METHOD === "link" ? "enlace" : "código";
    if (err?.status === 429) return setError(`Se enviaron muchos correos seguidos. Espera un rato antes de pedir otro ${what}.`);
    if (err && (err.status === undefined || err.status >= 500)) return setError(`No pudimos enviar el ${what}. Revisa tu conexión e intenta de nuevo.`);
    // Respuesta idéntica exista o no el correo: no se revela quién tiene cuenta.
    setTyped(clean);
    setCode("");
    setStep("code");
  };

  const verify = async (token: string) => {
    setBusy(true);
    setError("");
    const { error: err } = await createSupabaseBrowserClient().auth.verifyOtp({ email, token, type: "email" });
    if (err) {
      setBusy(false);
      setCode("");
      return setError("Ese código no es válido o ya venció. Revisa el correo o pide uno nuevo.");
    }
    router.refresh(); // el servidor ve la sesión nueva y decide: Admin o Acceso denegado
  };

  const onCode = (v: string) => {
    const digits = v.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setCode(digits);
    if (digits.length === CODE_LENGTH && !busy) void verify(digits);
  };

  return (
    <Frame>
      {step === "email" ? (
        <form onSubmit={sendCode} noValidate className="mt-6 flex flex-col gap-5">
          <p className="text-center text-lg text-graphite">{AUTH_METHOD === "link" ? "Escribe tu correo y te enviamos un enlace para entrar." : "Escribe tu correo y te enviamos un código para entrar."}</p>
          {linkFailed && <p role="alert" className="text-center text-base font-semibold text-[#b42318]">Ese enlace ya no sirve. Pide uno nuevo y ábrelo en este mismo equipo.</p>}
          <Field id="admin-email" label="Tu correo" hint={remembered && typed === null ? "Último correo usado en este equipo." : undefined} error={error}>
            <input id="admin-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} required ref={emailRef} value={email} onChange={(e) => setTyped(e.target.value)} aria-invalid={!!error} aria-describedby={error ? "admin-email-error" : undefined} className={inputClass} />
          </Field>
          <button type="submit" disabled={busy} className={primaryBtn}>{busy ? "Enviando…" : AUTH_METHOD === "link" ? "Enviar enlace de acceso" : "Enviar código"}</button>
          {remembered && typed === null && (
            <button type="button" disabled={busy} onClick={() => { setTyped(""); setError(""); emailRef.current?.focus(); }} className={`${ghostBtn} self-center`}>Usar otro correo</button>
          )}
        </form>
      ) : AUTH_METHOD === "link" ? (
        <div className="mt-6 flex flex-col gap-5">
          <p role="status" className="text-center text-lg text-graphite">
            Si <strong className="break-all text-carbon">{email}</strong> tiene acceso, te enviamos un enlace de acceso. Ábrelo desde el correo, <strong className="text-carbon">en este mismo equipo y navegador</strong>, para entrar.
          </p>
          <p className="text-center text-sm text-graphite">Revisa también la carpeta de spam. El enlace sirve una sola vez.</p>
          <div className="flex flex-col items-center gap-1">
            <button type="button" disabled={busy} onClick={() => void sendCode()} className={ghostBtn}>Enviar otro enlace</button>
            <button type="button" disabled={busy} onClick={() => { setTyped(""); setStep("email"); setError(""); }} className={ghostBtn}>Usar otro correo</button>
          </div>
          {error && <p role="alert" className="text-center text-base font-semibold text-[#b42318]">{error}</p>}
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); if (code.length === CODE_LENGTH) void verify(code); }} noValidate className="mt-6 flex flex-col gap-5">
          <p className="text-center text-lg text-graphite">Si <strong className="break-all text-carbon">{email}</strong> tiene acceso, te enviamos un código de {CODE_LENGTH} dígitos. Escríbelo aquí.</p>
          <Field id="admin-code" label={`Código de ${CODE_LENGTH} dígitos`} error={error}>
            <input ref={codeRef} id="admin-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={CODE_LENGTH} value={code} onChange={(e) => onCode(e.target.value)} aria-invalid={!!error} aria-describedby={error ? "admin-code-error" : undefined} className={`${inputClass} text-center text-3xl font-bold tracking-[0.5em]`} />
          </Field>
          <button type="submit" disabled={busy || code.length !== CODE_LENGTH} className={primaryBtn}>{busy ? "Entrando…" : "Entrar"}</button>
          <div className="flex flex-col items-center gap-1">
            <button type="button" disabled={busy} onClick={() => { setTyped(""); setStep("email"); setError(""); }} className={ghostBtn}>Usar otro correo</button>
            <button type="button" disabled={busy} onClick={() => void sendCode()} className={ghostBtn}>Enviar un código nuevo</button>
          </div>
          <p className="text-center text-sm text-graphite">También puedes tocar el botón del correo si lo abres en este mismo equipo.</p>
        </form>
      )}
    </Frame>
  );
}
