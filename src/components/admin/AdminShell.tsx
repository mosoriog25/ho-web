"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CalendarBlank, ClipboardText, House, UserCircle, Users } from "@phosphor-icons/react";
import { useAdmin as useAdminCtx } from "./AdminProvider";
import { Sheet, btnDanger, btnOutline, btnPrimary } from "./ui";
import { adminEnabled, hoMode } from "@/config/booking";
import { clearDemoData, loadDemoExamples } from "@/lib/data/demo-admin";
import { useAdminData } from "@/lib/data/use-admin";
import ContactChooser from "../ContactChooser";
import LogoutButton from "./LogoutButton";

const nav = [
  { href: "/admin", label: "Hoy", icon: House },
  { href: "/admin/agenda", label: "Agenda", icon: CalendarBlank },
  { href: "/admin/cotizaciones", label: "Cotizaciones", icon: ClipboardText },
  { href: "/admin/clientes", label: "Clientes", icon: Users },
] as const;

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { user, staff, setUser, toast } = useAdminCtx();
  const live = hoMode === "live";
  const data = useAdminData();
  const [menu, setMenu] = useState(false);

  if (!adminEnabled) {
    return (
      <div className="grid min-h-[100dvh] place-items-center bg-navy-950 px-6 text-center">
        <div className="max-w-md">
          <Image src="/images/branding/badge.png" alt="H&O" width={96} height={96} className="mx-auto" />
          <h1 className="mt-6 font-display text-2xl font-bold">H&amp;O Admin todavía no está activo</h1>
          <p className="mt-3 text-lg text-silver">Se activará cuando la agenda real esté lista.</p>
          <Link href="/" className="mt-6 inline-block text-lg font-semibold text-gold-light underline underline-offset-4">Ir a la web de H&amp;O</Link>
        </div>
      </div>
    );
  }

  const pending = data.appointments.filter((a) => a.status === "pendiente").length;
  const newQuotes = data.quotes.filter((q) => q.status === "nueva").length;
  const badge: Record<string, number> = { "/admin": pending, "/admin/cotizaciones": newQuotes };
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" || path.startsWith("/admin/solicitud") : path.startsWith(href));

  return (
    <div className="admin-root min-h-[100dvh] bg-navy-950 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-ivory lg:grid lg:grid-cols-[15rem_1fr]">
      <a href="#contenido-admin" className="skip-link">Saltar al contenido</a>
      {/* ------------- barra lateral (solo escritorio) */}
      <aside className="hidden border-r border-gold/20 lg:block">
        <div className="sticky top-0 flex h-[100dvh] flex-col p-5">
          <Link href="/admin" className="flex items-center gap-3">
            <Image src="/images/branding/badge.png" alt="" width={44} height={44} />
            <span className="font-display text-lg font-bold">H&amp;O Admin</span>
          </Link>
          <nav aria-label="Principal" className="mt-8 flex flex-col gap-1">
            {nav.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined} className={`press flex min-h-14 items-center gap-3 rounded-md px-4 text-lg font-semibold ${isActive(href) ? "bg-gold text-navy-950" : "hover:bg-navy-800"}`}>
                <Icon size={26} weight={isActive(href) ? "fill" : "regular"} aria-hidden="true" className="shrink-0" /> {label}
                {badge[href] > 0 && <span className="ml-auto grid min-w-7 place-items-center rounded-full bg-navy-950 px-2 text-sm font-bold text-gold-light"><span className="sr-only">Nuevas: </span>{badge[href]}</span>}
              </Link>
            ))}
          </nav>
          <button type="button" onClick={() => setMenu(true)} className="press mt-auto flex min-h-14 items-center gap-3 rounded-md px-4 text-left text-base hover:bg-navy-800">
            <UserCircle size={28} className="text-gold" aria-hidden="true" /> <span><span className="block font-semibold">{user}</span><span className="block text-sm text-silver">{live ? "Sesión iniciada" : "Datos de prueba"}</span></span>
          </button>
          {live && <LogoutButton className="press mb-1 mt-1 flex min-h-12 items-center gap-3 rounded-md px-4 text-base font-semibold text-silver hover:bg-navy-800" />}
        </div>
      </aside>

      <div className="min-w-0">
        {/* ------------- barra superior (móvil) */}
        <header className="sticky top-0 z-30 flex h-[calc(4rem+env(safe-area-inset-top))] items-center justify-between border-b border-gold/20 bg-navy-950/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md lg:hidden">
          <Link href="/admin" className="flex min-h-12 items-center gap-2.5">
            <Image src="/images/branding/badge.png" alt="" width={40} height={40} />
            <span className="font-display text-lg font-bold">H&amp;O Admin</span>
          </Link>
          <button type="button" onClick={() => setMenu(true)} className="press inline-flex min-h-12 items-center gap-2 rounded-md px-3 text-base font-semibold text-gold-light" aria-label={`Sesión de ${user}. Abrir opciones`}>
            <UserCircle size={26} aria-hidden="true" /> {user}
          </button>
        </header>

        {live ? (
          <>
            {data.error && (
              <div role="alert" className="flex flex-wrap items-center justify-center gap-x-3 border-b border-[#ff9b8f]/50 bg-[#ff9b8f]/10 px-4 py-2 text-center text-sm font-semibold text-[#ffb3a8]">
                No pudimos actualizar los datos.
                <button type="button" onClick={() => void data.refresh()} className="press min-h-10 px-2 font-bold underline underline-offset-4">Reintentar</button>
              </div>
            )}
            {data.testRules && (
              <p role="note" className="border-b border-gold/30 bg-gold/10 px-4 py-2 text-center text-sm font-semibold text-gold-light">
                Agenda de prueba: las reglas de horario son TEST y no están confirmadas por H&amp;O.
              </p>
            )}
          </>
        ) : (
          <p role="note" className="border-b border-gold/30 bg-gold/10 px-4 py-2 text-center text-sm font-semibold text-gold-light">
            MODO DEMO: datos de prueba, solo en este navegador.
          </p>
        )}

        <main id="contenido-admin" tabIndex={-1} className="mx-auto w-full max-w-2xl px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 lg:pb-12 lg:pt-10">{children}</main>

        {/* ------------- navegación inferior (móvil) */}
        <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-40 border-t border-gold/30 bg-navy-950/95 backdrop-blur-md lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
          <ul className="mx-auto grid max-w-2xl grid-cols-4">
            {nav.map(({ href, label, icon: Icon }) => {
              const on = isActive(href);
              return (
                <li key={href}>
                  <Link href={href} aria-current={on ? "page" : undefined} className={`press relative flex min-h-[4.5rem] flex-col items-center justify-center gap-1 text-[0.8125rem] font-bold ${on ? "text-gold-light" : "text-silver"}`}>
                    {on && <span aria-hidden="true" className="absolute inset-x-5 top-0 h-[3px] rounded-b-full bg-gold" />}
                    <span className="relative">
                      <Icon size={28} weight={on ? "fill" : "regular"} aria-hidden="true" />
                      {badge[href] > 0 && <span className="absolute -right-3 -top-1.5 grid min-w-5 place-items-center rounded-full bg-gold px-1 text-xs font-bold leading-5 text-navy-950"><span className="sr-only">{badge[href]} nuevas</span><span aria-hidden="true">{badge[href]}</span></span>}
                    </span>
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <Sheet open={menu} onClose={() => setMenu(false)} title="Opciones">
        {live ? (
          <>
            <p className="text-base text-silver">Sesión de</p>
            <p className="text-xl font-bold">{user}</p>
            <p className="break-all text-base text-silver">{staff?.email}</p>
            <div className="mt-4"><LogoutButton className={btnPrimary} /></div>
          </>
        ) : (
          <>
        <p className="text-base font-semibold text-silver">¿Quién está usando H&amp;O Admin?</p>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {(["Diego", "Cristóbal"] as const).map((u) => (
            <button key={u} type="button" aria-pressed={user === u} onClick={() => setUser(u)} className={`press min-h-14 rounded-md border-2 text-lg font-bold ${user === u ? "border-gold bg-gold text-navy-950" : "border-gold/40"}`}>{u}</button>
          ))}
        </div>
        <p className="mt-2 text-sm text-silver">En la versión final se entra con el correo de cada uno.</p>

        <p className="mt-6 text-base font-semibold text-silver">Datos de prueba</p>
        <div className="mt-2 flex flex-col gap-3">
          <button type="button" className={btnPrimary} onClick={() => { loadDemoExamples(); setMenu(false); toast("Ejemplos cargados"); }}>Cargar ejemplos</button>
          <button type="button" className={btnDanger} onClick={() => { clearDemoData(); setMenu(false); toast("Datos de prueba borrados"); }}>Borrar todos los datos de prueba</button>
        </div>

          </>
        )}

        <p className="mt-6 text-base font-semibold text-silver">¿Algo no funciona?</p>
        <div className="mt-2"><ContactChooser kind="whatsapp" message="Hola, necesito ayuda con H&O Admin." className={btnOutline}>Escribir por WhatsApp</ContactChooser></div>
      </Sheet>
    </div>
  );
}
