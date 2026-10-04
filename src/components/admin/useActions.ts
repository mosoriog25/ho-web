"use client";

import { useCallback, useMemo } from "react";
import { useAdmin } from "./AdminProvider";
import { adminApi } from "@/lib/data/use-admin";
import type { Appointment, AppointmentStatus } from "@/lib/data/types";
import { customerWhatsAppUrl } from "@/lib/phone";
import { msgCancelled, msgConfirmed, msgRescheduled } from "@/lib/messages";

/** Acciones sobre una reserva, con aviso en pantalla, "Deshacer" y atajo para avisar por WhatsApp. */
export function useAppointmentActions() {
  const { toast } = useAdmin();

  const setStatus = useCallback(
    async (a: Appointment, status: AppointmentStatus, message: string, wa?: string) => {
      const prev = a.status;
      await adminApi.setAppointmentStatus(a.id, status);
      toast(message, [
        { label: "Deshacer", onClick: () => void adminApi.setAppointmentStatus(a.id, prev) },
        ...(wa ? [{ label: "Avisar", href: customerWhatsAppUrl(a.customer.phone, wa) }] : []),
      ]);
    },
    [toast],
  );

  return useMemo(
    () => ({
      confirm: (a: Appointment) => setStatus(a, "confirmada", "Hora confirmada", msgConfirmed(a)),
      start: (a: Appointment) => setStatus(a, "en_servicio", "Auto en el taller"),
      cancel: (a: Appointment) => setStatus(a, "cancelada", a.status === "pendiente" ? "Solicitud rechazada" : "Hora cancelada", msgCancelled(a)),
      complete: async (a: Appointment, info: { workDone?: string; km?: number }) => {
        const prev = a.status;
        await adminApi.completeAppointment(a.id, info);
        toast("Trabajo terminado", [{ label: "Deshacer", onClick: () => void adminApi.setAppointmentStatus(a.id, prev) }]);
      },
      reschedule: async (a: Appointment, date: string, time: string) => {
        await adminApi.rescheduleAppointment(a.id, date, time);
        toast("Hora cambiada", [{ label: "Avisar", href: customerWhatsAppUrl(a.customer.phone, msgRescheduled({ ...a, date, time })) }]);
      },
    }),
    [setStatus, toast],
  );
}
