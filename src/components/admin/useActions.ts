"use client";

import { useCallback, useMemo } from "react";
import { useAdmin } from "./AdminProvider";
import { adminApi } from "@/lib/data/use-admin";
import { HoApiError, type Appointment, type AppointmentStatus } from "@/lib/data/types";
import { customerWhatsAppUrl } from "@/lib/phone";
import { msgCancelled, msgConfirmed, msgRescheduled } from "@/lib/messages";

/** Acciones sobre una reserva, con aviso en pantalla, "Deshacer" y atajo para avisar por WhatsApp. */
export function useAppointmentActions() {
  const { toast } = useAdmin();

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

  const setStatus = useCallback(
    async (a: Appointment, status: AppointmentStatus, message: string, wa?: string) => {
      const prev = a.status;
      if (!(await guard(() => adminApi.setAppointmentStatus(a.id, status)))) return;
      toast(message, [
        { label: "Deshacer", onClick: () => void guard(() => adminApi.setAppointmentStatus(a.id, prev)) },
        ...(wa ? [{ label: "Avisar", href: customerWhatsAppUrl(a.customer.phone, wa) }] : []),
      ]);
    },
    [toast, guard],
  );

  return useMemo(
    () => ({
      confirm: (a: Appointment) => setStatus(a, "confirmada", "Hora confirmada", msgConfirmed(a)),
      start: (a: Appointment) => setStatus(a, "en_servicio", "Auto en el taller"),
      cancel: (a: Appointment) => setStatus(a, "cancelada", a.status === "pendiente" ? "Solicitud rechazada" : "Hora cancelada", msgCancelled(a)),
      complete: async (a: Appointment, info: { workDone?: string; km?: number }) => {
        const prev = a.status;
        if (!(await guard(() => adminApi.completeAppointment(a.id, info)))) return;
        toast("Trabajo terminado", [{ label: "Deshacer", onClick: () => void guard(() => adminApi.setAppointmentStatus(a.id, prev)) }]);
      },
      // reschedule deja pasar el error: el panel de "Elige la nueva hora" lo muestra ahí mismo.
      reschedule: async (a: Appointment, date: string, time: string) => {
        await adminApi.rescheduleAppointment(a.id, date, time);
        toast("Hora cambiada", [{ label: "Avisar", href: customerWhatsAppUrl(a.customer.phone, msgRescheduled({ ...a, date, time })) }]);
      },
    }),
    [setStatus, toast, guard],
  );
}
