import { formatDateLong } from "./chile-time";
import { serviceById } from "@/config/services";
import type { Appointment } from "./data/types";

// Borradores de WhatsApp para el cliente. Diego/Cristóbal los pueden editar antes de enviar.
const first = (name: string) => name.replace(/\(demo\)/i, "").trim().split(" ")[0];
const detail = (a: Appointment) =>
  `${formatDateLong(a.date)} a las ${a.time} (${serviceById(a.serviceId)?.title ?? "servicio"}, ${a.vehicle.brand} ${a.vehicle.model})`;

export const msgHello = (name: string) => `Hola ${first(name)}, te escribimos de H&O Servicio Automotriz.`;
export const msgConfirmed = (a: Appointment) => `Hola ${first(a.customer.name)}, te confirmamos tu hora en H&O Servicio Automotriz: ${detail(a)}. ¡Te esperamos!`;
export const msgRescheduled = (a: Appointment) => `Hola ${first(a.customer.name)}, tu hora en H&O Servicio Automotriz quedó para ${detail(a)}. ¿Te acomoda?`;
export const msgCancelled = (a: Appointment) => `Hola ${first(a.customer.name)}, lamentablemente no podemos atender tu hora del ${formatDateLong(a.date)} a las ${a.time}. ¿Quieres que busquemos otro horario?`;
