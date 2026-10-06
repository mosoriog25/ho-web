"use client";

import { useCallback, useMemo, useRef } from "react";
import { useAdmin } from "./AdminProvider";
import { adminApi, useAdminData } from "@/lib/data/use-admin";
import { HoApiError, type Appointment, type AppointmentStatus } from "@/lib/data/types";
import { customerWhatsAppUrl } from "@/lib/phone";
import { msgCancelled, msgConfirmed, msgRescheduled } from "@/lib/messages";

/** Acciones sobre una reserva, con aviso en pantalla, "Deshacer" y atajo para avisar por WhatsApp. */
export function useAppointmentActions() {
  const { toast } = useAdmin();
  const { team } = useAdminData();
  // Un trabajo no admite dos acciones a la vez: un doble toque no repite la operación.
  const running = useRef(new Set<string>());

  /** Ejecuta un cambio; si falla (sin conexión, hora tomada) lo dice en lenguaje simple y no muestra el aviso de "listo". */
  const guard = useCallback(
    async (fn: () => Promise<void>) => {
      try {
        await fn();
        return true;
      } catch (e) {
        toast(e instanceof HoApiError && e.code === "slot_taken" ? "Esa hora ya no está libre." : "No se pudo guardar. Revisa tu conexión e intenta de nuevo.");
        return false;
      }
    },
    [toast],
  );

  /** Ejecuta `fn` solo si no hay otra acción en curso sobre el mismo trabajo. */
  const once = useCallback(async <T,>(id: string, fn: () => Promise<T>): Promise<T | undefined> => {
    if (running.current.has(id)) return undefined;
    running.current.add(id);
    try {
      return await fn();
    } finally {
      running.current.delete(id);
    }
  }, []);

  const setStatus = useCallback(
    (a: Appointment, status: AppointmentStatus, message: string, wa?: string) =>
      once(a.id, async () => {
        const prev = a.status;
        if (!(await guard(() => adminApi.setAppointmentStatus(a.id, status)))) return false;
        toast(message, [
          { label: "Deshacer", onClick: () => void guard(() => adminApi.setAppointmentStatus(a.id, prev)) },
          ...(wa ? [{ label: "Avisar", href: customerWhatsAppUrl(a.customer.phone, wa) }] : []),
        ]);
        return true;
      }),
    [toast, guard, once],
  );

  return useMemo(
    () => ({
      confirm: (a: Appointment) => setStatus(a, "confirmada", "Hora confirmada", msgConfirmed(a)),
      start: (a: Appointment) => setStatus(a, "en_servicio", "Auto en el taller"),
      cancel: (a: Appointment) => setStatus(a, "cancelada", a.status === "pendiente" ? "Solicitud rechazada" : "Hora cancelada", msgCancelled(a)),
      complete: (a: Appointment, info: { workDone?: string; km?: number }) =>
        once(a.id, async () => {
          const prev = a.status;
          if (!(await guard(() => adminApi.completeAppointment(a.id, info)))) return false;
          toast("Trabajo terminado", [{ label: "Deshacer", onClick: () => void guard(() => adminApi.setAppointmentStatus(a.id, prev)) }]);
          return true;
        }),
      // reschedule deja pasar el error: el panel de "Elige la nueva hora" lo muestra ahí mismo.
      reschedule: async (a: Appointment, date: string, time: string) => {
        if (running.current.has(a.id)) return;
        running.current.add(a.id);
        try {
          await adminApi.rescheduleAppointment(a.id, date, time);
        } finally {
          running.current.delete(a.id);
        }
        toast("Hora cambiada", [{ label: "Avisar", href: customerWhatsAppUrl(a.customer.phone, msgRescheduled({ ...a, date, time })) }]);
      },
      assign: (a: Appointment, memberId: string | null) =>
        once(a.id, async () => {
          const prev = a.assignedTo ?? null;
          if (prev === memberId) return;
          if (!(await guard(() => adminApi.assignAppointment(a.id, memberId)))) return;
          const name = team.find((m) => m.id === memberId)?.name;
          toast(name ? `Responsable: ${name}` : "Sin responsable", [{ label: "Deshacer", onClick: () => void guard(() => adminApi.assignAppointment(a.id, prev)) }]);
        }),
    }),
    [setStatus, toast, guard, once, team],
  );
}
