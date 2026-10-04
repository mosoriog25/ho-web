import { customerKey } from "./phone";
import type { Appointment, Quote, Vehicle } from "./data/types";

export type CustomerView = {
  id: string; // teléfono normalizado
  name: string;
  phone: string;
  email?: string;
  vehicles: (Vehicle & { lastKm?: number })[];
  appointments: Appointment[]; // todas, de la más reciente a la más antigua
  quotes: Quote[];
};

/** Arma la lista de clientes a partir de reservas y cotizaciones (un cliente = un teléfono). */
export function buildCustomers(appointments: Appointment[], quotes: Quote[]): CustomerView[] {
  const map = new Map<string, CustomerView>();
  const touch = (name: string, phone: string, email?: string) => {
    const id = customerKey(phone);
    let c = map.get(id);
    if (!c) {
      c = { id, name, phone, email, vehicles: [], appointments: [], quotes: [] };
      map.set(id, c);
    }
    if (email && !c.email) c.email = email;
    return c;
  };
  const sorted = [...appointments].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  for (const a of sorted) {
    const c = touch(a.customer.name, a.customer.phone, a.customer.email);
    c.appointments.push(a);
    let v = c.vehicles.find((x) => x.plate === a.vehicle.plate);
    if (!v) {
      v = { ...a.vehicle };
      c.vehicles.push(v);
    }
    if (a.km && (!v.lastKm || a.km > v.lastKm)) v.lastKm = a.km;
  }
  for (const q of quotes) {
    const c = touch(q.customer.name, q.customer.phone, q.customer.email);
    c.quotes.push(q);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function searchCustomers(list: CustomerView[], q: string): CustomerView[] {
  const t = norm(q.trim());
  if (!t) return list;
  const digits = t.replace(/\D/g, "");
  const plate = t.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return list.filter(
    (c) =>
      norm(c.name).includes(t) ||
      (digits.length >= 3 && c.id.includes(digits)) ||
      (plate.length >= 3 && c.vehicles.some((v) => v.plate.includes(plate))),
  );
}
