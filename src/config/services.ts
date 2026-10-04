// Fuente única de los servicios reales de H&O.
// `bookable`: se puede pedir hora en /agendar.
// `quotable`: se puede cotizar en /cotizar (con fotos).
// `contactOnly`: se resuelve hablando con Diego o Cristóbal.
//
// MAPEO PROPUESTO (por revisar con H&O; cambiar aquí no requiere tocar la lógica):
//  - Mantención, Revisiones técnicas, Lavado: se agendan.
//  - Reparaciones: se agenda y también se puede cotizar.
//  - Carrocería y pintura: primero cotización.
//  - Consignación: primero contacto/cotización, no es una hora de taller.
export type ServiceId =
  | "mantencion"
  | "revision-tecnica"
  | "reparaciones"
  | "carroceria-pintura"
  | "consignacion"
  | "lavado";

export type ServiceIconKey = "wrench" | "checklist" | "gear" | "paint" | "handshake" | "drop";

export type Service = {
  id: ServiceId;
  title: string;
  text: string;
  icon: ServiceIconKey;
  bookable: boolean;
  quotable: boolean;
  contactOnly: boolean;
};

export const services: Service[] = [
  { id: "mantencion", title: "Mantención", text: "Para un mejor rendimiento y mayor vida útil.", icon: "wrench", bookable: true, quotable: false, contactOnly: false },
  { id: "revision-tecnica", title: "Revisiones técnicas", text: "Preparación y asesoría completa.", icon: "checklist", bookable: true, quotable: false, contactOnly: false },
  { id: "reparaciones", title: "Reparaciones", text: "Soluciones rápidas y confiables.", icon: "gear", bookable: true, quotable: true, contactOnly: false },
  { id: "carroceria-pintura", title: "Carrocería y pintura", text: "Reparamos golpes y devolvemos el color.", icon: "paint", bookable: false, quotable: true, contactOnly: false },
  { id: "consignacion", title: "Consignación", text: "Te ayudamos a vender tu auto.", icon: "handshake", bookable: false, quotable: true, contactOnly: true },
  { id: "lavado", title: "Lavado de auto", text: "Tu auto siempre como nuevo.", icon: "drop", bookable: true, quotable: false, contactOnly: false },
];

export const bookableServices = services.filter((s) => s.bookable);
export const quotableServices = services.filter((s) => s.quotable);
export const serviceById = (id: string) => services.find((s) => s.id === id);
