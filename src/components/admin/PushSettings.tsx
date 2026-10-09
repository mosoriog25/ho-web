"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, BellRinging, DeviceMobile, X } from "@phosphor-icons/react";
import { useAdmin } from "./AdminProvider";
import { btnGhost, btnOutline, btnPrimary } from "./ui";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { currentSubscription, deviceLabel, disablePush, enablePush, permissionState, PUSH_EVENT, pushSupport, sendTestPush, syncPush, type PushSupport } from "@/lib/push-client";

type Device = { id: string; endpoint: string; user_agent: string | null; created_at: string };
type View = { support: PushSupport; permission: NotificationPermission | "unsupported"; here: string | null /* endpoint de este dispositivo */ };

async function readView(): Promise<View> {
  const sub = pushSupport() === "ok" && permissionState() === "granted" ? await currentSubscription() : null;
  return { support: pushSupport(), permission: permissionState(), here: sub?.endpoint ?? null };
}

/** Estado de los avisos en ESTE dispositivo. Se vuelve a leer cuando otra parte de la app lo cambia. */
function usePush() {
  const [view, setView] = useState<View | null>(null);
  useEffect(() => {
    let live = true;
    const read = () => void readView().then((v) => live && setView(v));
    read();
    window.addEventListener(PUSH_EVENT, read);
    return () => {
      live = false;
      window.removeEventListener(PUSH_EVENT, read);
    };
  }, []);
  return view;
}

/** Renueva en silencio el registro de este dispositivo al abrir H&O Admin (no pide nada). */
export function PushSync() {
  useEffect(() => {
    void syncPush();
  }, []);
  return null;
}

const DISMISS_KEY = "ho-push-banner-dismissed";
const readDismissed = () => {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
};

/** Invitación discreta bajo la barra superior. Un solo toque para activar; "Ahora no" la oculta y no vuelve a insistir. */
export function PushBanner({ onHelp }: { onHelp: () => void }) {
  const view = usePush();
  const { toast } = useAdmin();
  const [hidden, setHidden] = useState(readDismissed); // la barra no se dibuja hasta que `view` carga, ya en el navegador
  const [busy, setBusy] = useState(false);
  if (!view || hidden || view.permission === "granted" || view.permission === "denied") return null;
  if (view.support === "unsupported" || view.support === "inapp") return null;
  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignorar */
    }
    setHidden(true);
  };
  const needsInstall = view.support !== "ok";
  return (
    <div role="region" aria-label="Notificaciones" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-mist bg-white px-4 py-2 text-center text-sm font-bold">
      <span className="inline-flex items-center gap-1.5"><Bell size={18} weight="fill" aria-hidden="true" /> Entérate al instante de nuevas cotizaciones y solicitudes.</span>
      <span className="inline-flex items-center">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            if (needsInstall) return onHelp();
            setBusy(true);
            const r = await enablePush();
            setBusy(false);
            if (r.ok) toast("Notificaciones activadas en este dispositivo");
            else if (r.reason === "denied") onHelp();
            else if (r.reason !== "dismissed") toast("No pudimos activar las notificaciones. Inténtalo en Opciones.");
          }}
          className="press min-h-10 px-2 font-extrabold underline decoration-orange decoration-2 underline-offset-4"
        >
          {needsInstall ? "Cómo activarlas" : "Activar notificaciones"}
        </button>
        <button type="button" onClick={dismiss} className="press min-h-10 px-2 font-semibold text-graphite">Ahora no</button>
      </span>
    </div>
  );
}

function Steps({ items }: { items: string[] }) {
  return <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-base">{items.map((t) => <li key={t}>{t}</li>)}</ol>;
}

/** Sección "Notificaciones" de Opciones: activar, probar y desactivar por dispositivo, con instrucciones según el teléfono. */
export default function PushSettings() {
  const view = usePush();
  const { toast } = useAdmin();
  const [busy, setBusy] = useState(false);
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [msg, setMsg] = useState("");

  const [reload, setReload] = useState(0);
  const load = useCallback(async () => setReload((n) => n + 1), []);
  const granted = view?.permission === "granted";
  useEffect(() => {
    if (!granted) return;
    let live = true;
    void createSupabaseBrowserClient().from("push_subscriptions").select("id, endpoint, user_agent, created_at").order("created_at")
      .then(({ data }) => live && setDevices((data as Device[] | null) ?? []));
    return () => {
      live = false;
    };
  }, [granted, view?.here, reload]);

  if (!view) return null;
  const list = granted ? devices : null;
  const on = !!view.here && (list?.some((d) => d.endpoint === view.here) ?? true);

  const activate = async () => {
    setBusy(true);
    setMsg("");
    const r = await enablePush();
    setBusy(false);
    if (r.ok) return toast("Notificaciones activadas en este dispositivo");
    setMsg(
      r.reason === "denied" ? "Las notificaciones están bloqueadas para H&O Admin. Mira abajo cómo permitirlas."
      : r.reason === "dismissed" ? "No se activaron. Puedes intentarlo de nuevo cuando quieras."
      : r.reason === "config" ? "Los avisos todavía no están configurados en el servidor."
      : "No pudimos activar las notificaciones. Revisa tu conexión e inténtalo otra vez.",
    );
  };
  const deactivate = async () => {
    setBusy(true);
    const ok = await disablePush();
    setBusy(false);
    toast(ok ? "Notificaciones desactivadas en este dispositivo" : "No pudimos desactivarlas. Revisa tu conexión e inténtalo otra vez.");
  };
  const test = async () => {
    setBusy(true);
    const r = await sendTestPush();
    setBusy(false);
    toast(r === "sent" ? "Aviso de prueba enviado. Debería llegar en unos segundos." : r === "none" ? "Este dispositivo no está registrado. Actívalo primero." : "No pudimos enviar la prueba.");
  };
  const removeOther = async (d: Device) => {
    setBusy(true);
    try {
      await fetch("/api/admin/push/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: d.id }) });
      await load();
    } finally {
      setBusy(false);
    }
  };
  const others = (list ?? []).filter((d) => d.endpoint !== view.here);

  return (
    <section aria-labelledby="push-title" className="mt-6">
      <p id="push-title" className="flex items-center gap-2 text-base font-bold"><BellRinging size={20} aria-hidden="true" /> Notificaciones</p>

      {view.support === "ios-install" && (
        <div className="mt-2 rounded-lg bg-warm p-3">
          <p className="text-base font-semibold">En iPhone, los avisos solo funcionan con H&amp;O Admin en la pantalla de inicio.</p>
          <Steps items={["Abre esta página en Safari.", "Toca Compartir y luego «Agregar a pantalla de inicio».", "Abre H&O Admin desde el ícono nuevo, entra con tu PIN y vuelve a Opciones.", "Toca «Activar notificaciones»."]} />
          <p className="mt-2 text-sm text-graphite">Necesitas iOS 16.4 o más reciente.</p>
        </div>
      )}
      {view.support === "ios-old" && <p className="mt-2 rounded-lg bg-warm p-3 text-base">Este iPhone necesita iOS 16.4 o más reciente para recibir avisos. Actualízalo en Ajustes → General → Actualización de software.</p>}
      {view.support === "inapp" && <p className="mt-2 rounded-lg bg-warm p-3 text-base">Estás en el navegador de otra app. Abre H&amp;O Admin en Chrome (o tu navegador normal) para activar los avisos.</p>}
      {view.support === "unsupported" && <p className="mt-2 rounded-lg bg-warm p-3 text-base">Este navegador no permite avisos. En Android usa Chrome, Edge, Firefox o Samsung Internet; en computador, Chrome, Edge o Firefox.</p>}

      {view.support === "ok" && view.permission === "denied" && (
        <div className="mt-2 rounded-lg bg-warm p-3">
          <p className="text-base font-semibold">Las notificaciones están bloqueadas para H&amp;O Admin.</p>
          <p className="mt-1 text-base text-graphite">Para permitirlas, cambia el permiso desde el sistema y vuelve aquí:</p>
          <Steps items={["iPhone: Ajustes → Notificaciones → H&O Admin → Permitir notificaciones.", "Android (Chrome): toca el candado o ⓘ junto a la dirección → Permisos → Notificaciones → Permitir.", "Computador: toca el candado junto a la dirección → Notificaciones → Permitir."]} />
        </div>
      )}

      {view.support === "ok" && view.permission !== "denied" && (
        <div className="mt-2 flex flex-col gap-3">
          {on ? (
            <>
              <p className="flex items-center gap-2 text-base font-semibold"><span aria-hidden="true" className="size-2.5 rounded-full bg-orange" /> Activadas en este dispositivo</p>
              <button type="button" disabled={busy} onClick={test} className={btnOutline}>Enviar aviso de prueba</button>
              <button type="button" disabled={busy} onClick={deactivate} className={btnGhost}>Desactivar en este dispositivo</button>
            </>
          ) : (
            <>
              <p className="text-base text-graphite">Recibe un aviso cuando llegue una cotización o una solicitud de servicio, aunque H&amp;O Admin esté cerrado. En la pantalla bloqueada no se muestran datos de clientes.</p>
              <button type="button" disabled={busy} onClick={activate} className={btnPrimary + " !min-h-14 !text-base"}><Bell size={22} weight="bold" aria-hidden="true" /> {busy ? "Activando…" : "Activar notificaciones"}</button>
            </>
          )}
          {msg && <p role="alert" className="text-base font-semibold text-[#b42318]">{msg}</p>}
        </div>
      )}

      {others.length > 0 && (
        <div className="mt-4">
          <p className="text-base font-bold">Tus otros dispositivos con avisos</p>
          <ul className="mt-1 flex flex-col">
            {others.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 border-b border-mist py-1.5">
                <span className="inline-flex min-w-0 items-center gap-2 text-base"><DeviceMobile size={20} aria-hidden="true" className="shrink-0" /><span className="truncate">{deviceLabel(d.user_agent)}</span></span>
                <button type="button" disabled={busy} onClick={() => removeOther(d)} className="press inline-flex min-h-12 items-center gap-1 px-2 text-base font-bold text-graphite hover:text-carbon"><X size={16} weight="bold" aria-hidden="true" /> Quitar</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
