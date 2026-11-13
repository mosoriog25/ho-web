"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Bell, BellRinging, CheckCircle } from "@phosphor-icons/react";
import { useAdmin } from "./AdminProvider";
import { Sheet, btnOutline } from "./ui";
import { isoToWall } from "@/lib/attention-time";
import { adminApi, useAdminData } from "@/lib/data/use-admin";
import type { AppNotification } from "@/lib/data/types";
import { formatDayShort } from "@/lib/chile-time";

const when = (iso: string) => {
  const mins = Math.round((new Date().getTime() - Date.parse(iso)) / 60000);
  if (mins < 1) return "ahora";
  if (mins < 60) return `hace ${mins} min`;
  if (mins < 60 * 24) return `hace ${Math.floor(mins / 60)} h`;
  const w = isoToWall(iso);
  const f = formatDayShort(w.date);
  return `${f.day} ${f.month}, ${w.time}`;
};

/** Campanita del encabezado: contador de no leídas y panel de notificaciones persistentes (viven en la base, no en el navegador). */
export default function NotificationBell({ className = "" }: { className?: string }) {
  const data = useAdminData();
  const { toast } = useAdmin();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const busy = useRef(false);
  if (!data.ready || !data.tasksReady) return null;
  const n = data.unreadCount;

  const read = async (ids: string[] | "all") => {
    if (busy.current) return;
    busy.current = true;
    try {
      await adminApi.markNotificationsRead(ids);
    } catch {
      toast("No se pudo marcar como leída. Revisa tu conexión e intenta de nuevo.");
    } finally {
      busy.current = false;
    }
  };
  const go = (x: AppNotification) => {
    if (!x.readAt) void read([x.id]);
    setOpen(false);
    if (x.taskId) {
      router.push(`/admin/tareas#${x.taskId}`);
      window.setTimeout(() => window.dispatchEvent(new CustomEvent("ho-open-task", { detail: x.taskId })), 150);
    }
  };

  const Icon = n > 0 ? BellRinging : Bell;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={n > 0 ? `Notificaciones: ${n} sin leer` : "Notificaciones"} className={`press on-dark relative inline-flex size-11 items-center lg:size-12 justify-center rounded-full bg-white/10 text-white hover:bg-white/15 ${className}`}>
        <Icon size={26} weight={n > 0 ? "fill" : "regular"} aria-hidden="true" />
        {n > 0 && <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-orange px-1 text-xs font-extrabold leading-5 text-carbon">{n > 9 ? "9+" : n}</span>}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Notificaciones">
        {data.notifications.length === 0 ? (
          <p className="rounded-xl border-2 border-dashed border-steel/60 px-4 py-8 text-center text-base text-graphite">No tienes notificaciones. Aquí verás las tareas que te asignen y sus recordatorios.</p>
        ) : (
          <>
            {n > 0 && <button type="button" onClick={() => void read("all")} className={btnOutline + " !min-h-12"}><CheckCircle size={20} weight="bold" aria-hidden="true" /> Marcar todas como leídas ({n})</button>}
            <ul className="mt-3 flex flex-col gap-2">
              {data.notifications.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => go(x)} className={`press flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left hover:bg-warm ${x.readAt ? "border-mist bg-white" : "border-carbon bg-white"}`}>
                    <span aria-hidden="true" className={`mt-2 size-2.5 shrink-0 rounded-full ${x.readAt ? "bg-transparent" : "bg-orange"}`} />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-base leading-snug ${x.readAt ? "font-semibold" : "font-extrabold"}`}>{!x.readAt && <span className="sr-only">Sin leer. </span>}{x.title}</span>
                      {x.body && <span className="block text-sm text-graphite">{x.body}</span>}
                      <span className="block text-sm text-graphite">{when(x.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Sheet>
    </>
  );
}
