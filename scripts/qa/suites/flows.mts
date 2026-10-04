// G2/G4: una reserva y una cotización TEST de punta a punta por la API pública. Se ELIMINAN al terminar.
import { check, fakeIp, http, isLive, section, serviceClient, skip } from "../lib.mts";

const PHONES = ["56955509901", "56955509902"];
const PLATE = "TSTF01";

export async function run() {
  if (!(await isLive())) return skip("el servidor no está en modo live");
  const svc = serviceClient();
  const codes: { appt?: string; quote?: string } = {};
  const cnt = async (t: string) => (await svc.from(t).select("*", { count: "exact", head: true })).count ?? -1;
  const before = { appointments: await cnt("appointments"), quotes: await cnt("quotes"), customers: await cnt("customers"), vehicles: await cnt("vehicles") };
  try {
    section("Reserva real (nace 'pendiente')");
    const av = await (await http("/api/availability", { ip: fakeIp(40) })).json();
    const day = Object.keys(av.availability).sort().find((d) => av.availability[d].length >= 1);
    if (!day) return skip("no hay horas libres para reservar");
    const time = av.availability[day][av.availability[day].length - 1];
    const ra = await http("/api/appointments", { method: "POST", ip: fakeIp(41), body: { serviceId: "mantencion", vehicle: { plate: PLATE, brand: "TEST", model: "QA", year: 2018 }, customer: { name: "TEST QA Reserva", phone: "+56 9 5550 9901", email: "qa.test@example.com" }, date: day, time, comment: "QA automática (TEST)" } });
    const ja = await ra.json(); codes.appt = ja.code;
    check("POST /api/appointments -> 200 con código HO-XXXX", ra.status === 200 && /^HO-[A-Z0-9]{4}$/.test(ja.code ?? ""), ja.code ?? JSON.stringify(ja));
    const row = (await svc.from("appointments").select("status,slot_date,slot_time,customer:customers(name,phone),vehicle:vehicles(plate)").eq("code", ja.code).single()).data as unknown as { status: string; slot_date: string; slot_time: string; customer: { phone: string }; vehicle: { plate: string } } | null;
    check("guardada como 'pendiente', con teléfono en dígitos y patente normalizada", row?.status === "pendiente" && row.customer.phone === PHONES[0] && row.vehicle.plate === PLATE && row.slot_date === day && row.slot_time.startsWith(time));
    // El parámetro de la URL evita la caché de 15 s de la CDN (la ruta lo ignora).
    const av2 = await (await http(`/api/availability?qa=${Date.now()}`, { ip: fakeIp(42) })).json();
    check("la hora reservada ya no se ofrece al público", !(av2.availability[day] ?? []).includes(time));
    const dup = await http("/api/appointments", { method: "POST", ip: fakeIp(43), body: { serviceId: "mantencion", vehicle: { plate: "TSTF02", brand: "TEST", model: "QA" }, customer: { name: "TEST QA Otro", phone: "+56 9 5550 9902" }, date: day, time } });
    check("la misma hora pedida por otra persona es rechazada (409)", dup.status === 409);

    section("Cotización real sin fotos (nace 'nueva')");
    const rq = await http("/api/quotes", { method: "POST", ip: fakeIp(44), body: { serviceId: "reparaciones", customer: { name: "TEST QA Cotización", phone: "+56 9 5550 9902" }, vehicle: { brand: "TEST", model: "QA", plate: "" }, description: "QA automática (TEST): sin fotos", paths: [] } });
    const jq = await rq.json(); codes.quote = jq.code;
    check("POST /api/quotes -> 200 con código HO-CXXX", rq.status === 200 && /^HO-C[A-Z0-9]{3}$/.test(jq.code ?? ""), jq.code ?? JSON.stringify(jq));
    const q = (await svc.from("quotes").select("status,photos:quote_photos(id)").eq("code", jq.code).single()).data as unknown as { status: string; photos: unknown[] } | null;
    check("guardada como 'nueva' y sin fotos", q?.status === "nueva" && q.photos.length === 0);
  } finally {
    section("Limpieza de los datos TEST de esta suite");
    if (codes.appt) await svc.from("appointments").delete().eq("code", codes.appt);
    if (codes.quote) await svc.from("quotes").delete().eq("code", codes.quote);
    await svc.from("vehicles").delete().in("plate", [PLATE, "TSTF02"]);
    await svc.from("customers").delete().in("phone", PHONES);
    const after = { appointments: await cnt("appointments"), quotes: await cnt("quotes"), customers: await cnt("customers"), vehicles: await cnt("vehicles") };
    check("las tablas quedaron exactamente como antes", JSON.stringify(after) === JSON.stringify(before), JSON.stringify(after));
  }
}
