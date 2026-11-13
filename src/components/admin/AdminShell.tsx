"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { ArrowRight, CalendarBlank, CheckSquare, ClipboardText, DotsThreeCircle, FilePdf, GearSix, House, ListMagnifyingGlass, Users } from "@phosphor-icons/react";
import { useAdmin as useAdminCtx } from "./AdminProvider";
import { Sheet, btnDanger, btnOutline, btnPrimary } from "./ui";
import { adminEnabled, hoMode } from "@/config/booking";
import { clearDemoData, loadDemoExamples } from "@/lib/data/demo-admin";
import { useAdminData } from "@/lib/data/use-admin";
import BrandLogo from "../home/BrandLogo";
import ContactChooser from "../ContactChooser";
import LogoutButton from "./LogoutButton";
import PushSettings, { PushBanner, PushSync } from "./PushSettings";
import NotificationBell from "./NotificationBell";

const nav = [
  { href: "/admin", label: "Hoy", icon: House },
  { href: "/admin/agenda", label: "Agenda", icon: CalendarBlank },
  { href: "/admin/tareas", label: "Tareas", icon: CheckSquare },
  { href: "/admin/cotizaciones", label: "Cotizaciones", icon: ClipboardText },
  { href: "/admin/clientes", label: "Clientes", icon: Users },
] as const;

/** Barra inferior (solo móvil): las cuatro tareas diarias + «Más». */
const tabs = [
  { href: "/admin", label: "Inicio", short: "Inicio", icon: House },
  { href: "/admin/cotizaciones", label: "Cotizaciones", short: "Cotiz.", icon: ClipboardText },
  { href: "/admin/agenda", label: "Agenda", short: "Agenda", icon: CalendarBlank },
  { href: "/admin/tareas", label: "Tareas", short: "Tareas", icon: CheckSquare },
] as const;
const navItem = (on: boolean) => `press relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-[1.25rem] px-0.5 text-[0.65rem] font-bold leading-none tracking-tight transition-colors duration-200 ${on ? "bg-carbon text-white" : "text-graphite"}`;

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

/** Quién está usando la app: círculo con la inicial + nombre. Se toca para abrir Opciones. */
function UserChip({ name, onClick, label }: { name: string; onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="press on-dark inline-flex min-h-11 max-w-[10rem] items-center gap-2 rounded-full bg-white/10 py-0.5 pl-0.5 pr-3.5 text-sm font-bold text-white hover:bg-white/15 lg:min-h-12 lg:max-w-none lg:gap-2.5 lg:py-1 lg:pl-1 lg:pr-4 lg:text-base">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-orange font-display text-base font-extrabold text-carbon lg:text-lg">{name.charAt(0).toUpperCase()}</span>
      <span className="truncate">{name}</span>
    </button>
  );
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { user, staff, setUser, toast } = useAdminCtx();
  const live = hoMode === "live";
  const data = useAdminData();
  const [menu, setMenu] = useState(false);
  const [more, setMore] = useState(false);
  const router = useRouter();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);

  if (!adminEnabled) {
    return (
      <div className="admin-root grid min-h-[100dvh] place-items-center bg-warm px-6 text-center text-carbon">
        <div className="max-w-md">
          <BrandLogo className="mx-auto h-16 w-auto" />
          <h1 className="mt-6 font-display text-2xl font-extrabold">H&amp;O Admin todavía no está activo</h1>
          <p className="mt-3 text-lg text-graphite">Se activará cuando la agenda real esté lista.</p>
          <Link href="/" className="mt-6 inline-block text-lg font-bold underline decoration-orange decoration-2 underline-offset-4">Ir a la web de H&amp;O</Link>
        </div>
      </div>
    );
  }

  const pending = data.appointments.filter((a) => a.status === "pendiente").length;
  const newQuotes = data.quotes.filter((q) => q.status === "nueva").length;
  const badge: Record<string, number> = { "/admin": pending, "/admin/cotizaciones": newQuotes, "/admin/tareas": data.tasksReady ? data.unreadCount : 0 };
  const moreOn = path.startsWith("/admin/clientes") || path.startsWith("/admin/presupuesto");
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" || path.startsWith("/admin/solicitud") : path.startsWith(href));

  return (
    <div className="admin-root min-h-[100dvh] bg-warm pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-carbon lg:grid lg:grid-cols-[16rem_1fr]">
      <a href="#contenido-admin" className="skip-link">Saltar al contenido</a>

      {/* ------------- barra lateral (solo escritorio) */}
      <aside className="on-dark hidden bg-carbon text-white lg:block">
        <div className="sticky top-0 flex h-[100dvh] flex-col p-5">
          <Link href="/admin" aria-label="H&O Admin, ir a Hoy" className="press block rounded-lg py-1">
            <BrandLogo variant="white" className="h-14 w-auto" />
            <span className="mt-1 block text-[0.6875rem] font-bold uppercase tracking-[0.22em] text-steel">Admin</span>
          </Link>
          <nav aria-label="Principal" className="mt-8 flex flex-col gap-1.5">
            {nav.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined} className={`press flex min-h-14 items-center gap-3 rounded-lg px-4 text-lg font-bold ${isActive(href) ? "bg-white text-carbon" : "text-white/85 hover:bg-white/10"}`}>
                <Icon size={26} weight={isActive(href) ? "fill" : "regular"} aria-hidden="true" className="shrink-0" /> {label}
                {badge[href] > 0 && <span className="ml-auto grid min-w-7 place-items-center rounded-full bg-orange px-2 text-sm font-extrabold text-carbon"><span className="sr-only">Nuevas: </span>{badge[href]}</span>}
              </Link>
            ))}
          </nav>
          <div className="mt-auto flex flex-col items-start gap-2">
            <div className="flex items-center gap-2"><UserChip name={user} onClick={() => setMenu(true)} label={`Sesión de ${user}. Abrir opciones`} /><NotificationBell /></div>
            <p className="px-1 text-sm text-steel">{live ? "Sesión iniciada" : "Datos de prueba"}</p>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        {/* ------------- barra superior (móvil) */}
        <header className="on-dark sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between bg-carbon px-4 pt-[env(safe-area-inset-top)] text-white lg:hidden">
          <Link href="/admin" aria-label="H&O Admin, ir a Hoy" className="press flex min-h-11 items-center"><BrandLogo variant="white" className="h-8 w-auto" /></Link>
          <div className="flex items-center gap-2"><NotificationBell /><UserChip name={user} onClick={() => setMenu(true)} label={`Sesión de ${user}. Abrir opciones`} /></div>
        </header>

        {!online && (
          <p role="alert" className="bg-white px-4 py-2 text-center text-sm font-extrabold text-[#b42318]">Sin conexión. H&amp;O Admin necesita internet para mostrar y guardar los datos.</p>
        )}
        {live ? (
          <>
            <PushSync />
            <PushBanner onHelp={() => setMenu(true)} />
            {data.expired && (
              <div role="alert" className="flex flex-wrap items-center justify-center gap-x-3 border-b-2 border-carbon bg-white px-4 py-2 text-center text-sm font-bold">
                Tu sesión venció.
                <button type="button" onClick={() => router.refresh()} className="press min-h-10 px-2 font-extrabold underline decoration-orange decoration-2 underline-offset-4">Entrar de nuevo</button>
              </div>
            )}
            {data.error && !data.expired && (
              <div role="alert" className="flex flex-wrap items-center justify-center gap-x-3 border-b-2 border-[#b42318] bg-white px-4 py-2 text-center text-sm font-bold text-[#b42318]">
                No pudimos actualizar los datos.
                <button type="button" onClick={() => void data.refresh()} className="press min-h-10 px-2 font-extrabold underline underline-offset-4">Reintentar</button>
              </div>
            )}
            {data.testRules && <p role="note" className="border-b border-mist bg-white px-4 py-1.5 text-center text-xs font-semibold text-graphite sm:text-sm">Agenda de prueba: las reglas de horario son TEST y no están confirmadas por H&amp;O.</p>}
          </>
        ) : (
          <p role="note" className="border-b border-mist bg-mist/60 px-4 py-1 text-center text-[0.6875rem] font-bold uppercase tracking-[0.06em] text-graphite">Modo demo · datos de prueba en este navegador</p>
        )}

        <main id="contenido-admin" tabIndex={-1} className={`mx-auto w-full ${path.startsWith("/admin/agenda") ? "max-w-6xl" : "max-w-2xl"} px-4 pb-[calc(6.75rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pt-6 lg:pb-12 lg:pt-10`}>{children}</main>

        {/* ------------- navegación inferior (móvil) */}
        <nav aria-label="Secciones" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 lg:hidden" style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))", paddingLeft: "max(0.75rem, env(safe-area-inset-left))", paddingRight: "max(0.75rem, env(safe-area-inset-right))" }}>
          <ul className="admin-glass pointer-events-auto mx-auto grid max-w-md grid-cols-5 gap-0.5 rounded-[1.75rem] p-1.5">
            {tabs.map(({ href, label, short, icon: Icon }) => {
              const on = isActive(href);
              return (
                <li key={href} className="min-w-0">
                  <Link href={href} aria-current={on ? "page" : undefined} className={navItem(on)}>
                    <span className="relative">
                      <Icon size={23} weight={on ? "fill" : "regular"} aria-hidden="true" />
                      {badge[href] > 0 && <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-orange px-1 text-[0.625rem] font-extrabold leading-none text-carbon ring-2 ring-white"><span className="sr-only">{badge[href]} nuevas</span><span aria-hidden="true">{badge[href]}</span></span>}
                    </span>
                    <span className="max-w-full truncate"><span className="min-[380px]:hidden">{short}</span><span className="max-[379px]:hidden">{label}</span></span>
                  </Link>
                </li>
              );
            })}
            <li className="min-w-0">
              <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" className={navItem(moreOn) + " w-full"}>
                <DotsThreeCircle size={23} weight={moreOn ? "fill" : "regular"} aria-hidden="true" />
                Más
              </button>
            </li>
          </ul>
        </nav>
      </div>

      <Sheet open={more} onClose={() => setMore(false)} title="Más">
        <ul className="flex flex-col gap-2.5">
          {([
            { href: "/admin/clientes", label: "Clientes y vehículos", sub: "Fichas e historial", icon: Users },
            { href: "/admin/presupuesto", label: "Crear presupuesto PDF", sub: "Sin crear cotización", icon: FilePdf },
            { href: "/admin/cotizaciones/seguimiento", label: "Seguimiento de cotizaciones", sub: "Quién respondió y confirmó", icon: ListMagnifyingGlass },
          ] as const).map(({ href, label, sub, icon: Icon }) => (
            <li key={href}>
              <Link href={href} onClick={() => setMore(false)} className="press flex min-h-16 items-center gap-4 rounded-xl border border-mist bg-white px-4 hover:bg-warm">
                <Icon size={26} aria-hidden="true" className="shrink-0" />
                <span className="min-w-0 flex-1"><span className="block text-lg font-extrabold leading-tight">{label}</span><span className="block text-base text-graphite">{sub}</span></span>
                <ArrowRight size={20} weight="bold" aria-hidden="true" className="shrink-0" />
              </Link>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => { setMore(false); setMenu(true); }} className="press flex min-h-16 w-full items-center gap-4 rounded-xl border border-mist bg-white px-4 text-left hover:bg-warm">
              <GearSix size={26} aria-hidden="true" className="shrink-0" />
              <span className="min-w-0 flex-1"><span className="block text-lg font-extrabold leading-tight">Opciones</span><span className="block text-base text-graphite">{live ? "Sesión y avisos" : "Usuario y datos de prueba"}</span></span>
              <ArrowRight size={20} weight="bold" aria-hidden="true" className="shrink-0" />
            </button>
          </li>
        </ul>
      </Sheet>

      <Sheet open={menu} onClose={() => setMenu(false)} title="Opciones">
        {live ? (
          <>
            <p className="text-base text-graphite">Sesión de</p>
            <p className="text-xl font-extrabold">{user}</p>
            <p className="break-all text-base text-graphite">{staff?.email}</p>
            <PushSettings />
            <div className="mt-6"><LogoutButton className={btnOutline} /></div>
          </>
        ) : (
          <>
            <p className="text-base font-bold">¿Quién está usando H&amp;O Admin?</p>
            <div className="mt-2 grid grid-cols-2 gap-3">
              {(["Diego", "Cristóbal"] as const).map((u) => (
                <button key={u} type="button" aria-pressed={user === u} onClick={() => setUser(u)} className={`press min-h-14 rounded-lg border-2 text-lg font-extrabold ${user === u ? "border-carbon bg-carbon text-white" : "border-steel bg-white text-carbon"}`}>{u}</button>
              ))}
            </div>
            <p className="mt-2 text-sm text-graphite">En la versión final se entra con el correo de cada uno.</p>

            <p className="mt-6 text-base font-bold">Datos de prueba</p>
            <div className="mt-2 flex flex-col gap-3">
              <button type="button" className={btnPrimary} onClick={() => { loadDemoExamples(); setMenu(false); toast("Ejemplos cargados"); }}>Cargar ejemplos</button>
              <button type="button" className={btnDanger} onClick={() => { clearDemoData(); setMenu(false); toast("Datos de prueba borrados"); }}>Borrar todos los datos de prueba</button>
            </div>
          </>
        )}

        <p className="mt-6 text-base font-bold">¿Algo no funciona?</p>
        <div className="mt-2"><ContactChooser kind="whatsapp" message="Hola, necesito ayuda con H&O Admin." className={btnOutline}>Escribir por WhatsApp</ContactChooser></div>
      </Sheet>
    </div>
  );
}
