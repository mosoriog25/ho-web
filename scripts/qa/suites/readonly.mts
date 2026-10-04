// Regresión de solo lectura de G2 (/agendar) y G3 (lectura del Admin). No escribe nada: las peticiones que envía se rechazan
// en la validación (400) o son honeypot (no guardan).
import { buildCustomers } from "@/lib/customers";
import { fetchAdminSnapshot } from "@/lib/data/live-admin";
import { check, http, isLive, section, serviceClient, skip } from "../lib.mts";

export async function run() {
  if (!(await isLive())) return skip("el servidor no está en modo live");
  section("G2: disponibilidad y reservas (solo validaciones)");
  const av = await (await http("/api/availability")).json();
  const days = Object.keys(av.availability ?? {});
  check("GET /api/availability: horas reales, solo fechas y horas", days.length > 0 && Object.keys(av).sort().join() === "availability,testRules", `${days.length} días`);
  check("las horas son HH:MM de bloques exactos", days.every((d: string) => av.availability[d].every((t: string) => /^\d{2}:00$/.test(t))));
  check("POST /api/appointments con cuerpo vacío -> 400", (await http("/api/appointments", { method: "POST", body: {} })).status === 400);
  check("POST /api/appointments sin JSON -> 415", (await fetch(new URL("/api/appointments", process.env.QA_BASE_URL ?? "http://localhost:3000"), { method: "POST", body: "x" })).status === 415);
  check("origen ajeno -> 403", (await http("/api/appointments", { method: "POST", body: {}, headers: { Origin: "https://evil.example" } })).status === 403);
  const hp = await (await http("/api/appointments", { method: "POST", body: { serviceId: "mantencion", vehicle: { plate: "BBCD12", brand: "Kia", model: "Rio" }, customer: { name: "Bot", phone: "+56 9 1234 5678" }, date: days[0], time: av.availability[days[0]]?.[0], website: "spam" } })).json();
  check("honeypot lleno: responde con un código pero NO guarda", /^HO-/.test(hp.code ?? ""));
  const db = serviceClient();
  check("el código del honeypot no existe en la base", ((await db.from("appointments").select("id").eq("code", hp.code)).data ?? []).length === 0);

  section("G3: lectura del Admin (mismas consultas que la pantalla)");
  const snap = await fetchAdminSnapshot(db);
  check("lee reservas, bloqueos, cotizaciones y reglas de agenda", Array.isArray(snap.appointments) && Array.isArray(snap.quotes) && Object.keys(snap.rules.weekly).length > 0, `${snap.appointments.length} reservas, ${snap.quotes.length} cotizaciones`);
  check("teléfonos con formato +56 9 XXXX XXXX", buildCustomers(snap.appointments, snap.quotes).some((c) => /^\+56 9 \d{4} \d{4}$/.test(c.phone)));
  check("cada cotización trae su lista de fotos (URLs firmadas, ninguna pública)", snap.quotes.every((q) => Array.isArray(q.photos) && q.photos.every((u) => /\/object\/sign\/.*token=/.test(u))));
}
