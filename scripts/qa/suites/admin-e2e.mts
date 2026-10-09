// G3: acciones del Admin con el código REAL (createLiveAdminApi / fetchAdminSnapshot) y una sesión de staff verdadera (RLS).
// REQUIERE --allow-writes --allow-auth-links: genera UN enlace de acceso para el primer usuario de public.staff SIN enviar
// correo (generateLink + verifyOtp). OJO: en Supabase cada usuario tiene un solo token de enlace vigente; generar otro
// invalida el anterior (no ejecutes esta suite mientras alguien espera un enlace por correo).
// Crea y ELIMINA sus propios datos TEST (2 reservas, 1 cotización, bloqueos); no toca ningún otro dato.
import { buildCustomers, searchCustomers } from "@/lib/customers";
import { createLiveAdminApi, fetchAdminSnapshot } from "@/lib/data/live-admin";
import { HoApiError } from "@/lib/data/types";
import { anonClient, check, fakeIp, http, isLive, section, serviceClient, skip } from "../lib.mts";

const PHONES = ["56955509201", "56955509202", "56955509203"];
const PLATES = ["TSTQ01", "TSTQ02"];

export async function run() {
  if (!(await isLive())) return skip("el servidor no está en modo live");
  const svc = serviceClient();
  const created = { codes: [] as string[], quoteIds: [] as string[], blocks: [] as string[] };
  const others = async () => JSON.stringify(((await svc.from("appointments").select("id,code,status,slot_date,slot_time,updated_at").not("code", "in", `(${created.codes.map((c) => `"${c}"`).join(",") || '"-"'})`).order("created_at")).data ?? []));
  const rejects = async (p: Promise<unknown>) => { try { await p; return null; } catch (e) { return e as Error; } };
  const before = await others();
  try {
    section("0. Sesión de staff real (sin enviar correo)");
    const staffRow = (await svc.from("staff").select("email,display_name").limit(1).single()).data;
    if (!staffRow) return skip("no hay usuarios en public.staff");
    const link = await svc.auth.admin.generateLink({ type: "magiclink", email: staffRow.email });
    const db = anonClient();
    const ver = await db.auth.verifyOtp({ token_hash: link.data?.properties?.hashed_token ?? "", type: "magiclink" });
    check("sesión de staff activa", !link.error && !ver.error && !!ver.data.session);
    if (!ver.data?.session) return;
    check("el staff ve su fila en public.staff (RLS staff_self)", (await db.from("staff").select("display_name").maybeSingle()).data?.display_name === staffRow.display_name);

    section("1. Sin sesión (anon): no lee ni escribe nada");
    const anon = anonClient();
    for (const t of ["appointments", "customers", "vehicles", "quotes", "time_blocks", "availability_rules", "staff", "rate_limits"]) { const r = await anon.from(t).select("*").limit(1); check(`anon no puede leer ${t}`, !!r.error || (r.data ?? []).length === 0); }
    check("anon no puede insertar bloqueos ni actualizar reservas", !!(await anon.from("time_blocks").insert({ slot_date: "2030-01-01", slot_time: "10:00" })).error && !!(await anon.from("appointments").update({ status: "cancelada" }).eq("id", uuidZero)).error);
    check("anon no puede ejecutar las funciones de reservas, cotizaciones ni límites", !!(await anon.rpc("create_appointment_request", { p_code: "HO-ANON" })).error && !!(await anon.rpc("create_quote_request", {})).error && !!(await anon.rpc("rate_limit_hit", { p_key: "x", p_limit: 1, p_window_seconds: 60 })).error);

    section("2. Datos TEST de partida (2 reservas por la API pública)");
    const a0 = (await (await http(`/api/availability?qa=${Date.now()}`, { ip: fakeIp(60) })).json()).availability as Record<string, string[]>;
    const day = Object.keys(a0).sort().find((d) => a0[d].length >= 5);
    const day2 = Object.keys(a0).sort().find((d) => d !== day);
    if (!day || !day2) return skip("no hay suficientes horas libres (se necesitan 5 en un día y otro día)");
    const [sA, sB, sC, sD] = a0[day];
    const post = async (i: number, time: string) => (await http("/api/appointments", { method: "POST", ip: fakeIp(61 + i), body: { serviceId: "mantencion", vehicle: { plate: PLATES[i - 1], brand: "TEST", model: "QA", year: 2018 }, customer: { name: `TEST QA Admin ${i}`, phone: `+56 9 5550 920${i}`, email: `qa.admin.${i}@example.com` }, date: day, time, comment: "QA automática (TEST)" } })).json();
    const rA = await post(1, sA), rB = await post(2, sB); created.codes.push(rA.code, rB.code);
    check("2 reservas creadas", !!rA.code && !!rB.code, `${rA.code}, ${rB.code}`);

    section("3. Lectura del Admin con la sesión de staff (RLS)");
    const snap = await fetchAdminSnapshot(db);
    const A = snap.appointments.find((a) => a.code === rA.code)!, Bk = snap.appointments.find((a) => a.code === rB.code)!;
    check("solicitudes nuevas como 'pendiente', con teléfono formateado y patente", A?.status === "pendiente" && Bk?.status === "pendiente" && /^\+56 9 5550 9201$/.test(A.customer.phone) && A.vehicle.plate === PLATES[0]);
    check("el staff ve todas las reservas y las reglas", snap.appointments.length >= 2 && Object.keys(snap.rules.weekly).length > 0);

    const api = createLiveAdminApi({ db: () => db, snapshot: async () => fetchAdminSnapshot(db), after: async () => {} });
    const row = async (code: string) => (await svc.from("appointments").select("status,slot_date,slot_time,work_done,km").eq("code", code).single()).data!;
    section("4. Confirmar, en servicio y terminar con km");
    await api.setAppointmentStatus(A.id, "confirmada"); check("confirmar persiste", (await row(rA.code)).status === "confirmada");
    await api.setAppointmentStatus(A.id, "en_servicio"); check("'llegó el auto' persiste", (await row(rA.code)).status === "en_servicio");
    await api.completeAppointment(A.id, { workDone: "TEST QA: cambio de aceite", km: 85000 });
    const done = await row(rA.code); check("terminar: estado, trabajo y km persisten", done.status === "completada" && done.work_done === "TEST QA: cambio de aceite" && done.km === 85000);

    section("5. Historial y búsqueda");
    const snap2 = await fetchAdminSnapshot(db); const customers = buildCustomers(snap2.appointments, snap2.quotes);
    check("la ficha muestra el trabajo y el km", customers.find((c) => c.name === "TEST QA Admin 1")?.vehicles.some((v) => v.lastKm === 85000) === true);
    check("búsqueda por nombre, teléfono y patente", searchCustomers(customers, "qa admin").length >= 2 && searchCustomers(customers, "5550 9201").length >= 1 && searchCustomers(customers, "tstq02").length >= 1 && searchCustomers(customers, "zzzzzz").length === 0);

    section("6. Cancelar y deshacer (libera y vuelve a ocupar la hora)");
    const free = async (d: string, t: string) => ((await (await http(`/api/availability?qa=${Date.now()}`, { ip: fakeIp(70) })).json()).availability[d] ?? []).includes(t);
    await api.setAppointmentStatus(Bk.id, "cancelada"); check("cancelar libera la hora en la web pública", (await row(rB.code)).status === "cancelada" && (await free(day, sB)));
    await api.setAppointmentStatus(Bk.id, "pendiente"); check("deshacer vuelve a ocupar la hora", !(await free(day, sB)));

    section("7. Cambiar hora: validación y última barrera de la base");
    await api.rescheduleAppointment(Bk.id, day, sC);
    check("cambiar hora persiste: libera la anterior y ocupa la nueva", (await row(rB.code)).slot_time.startsWith(sC) && (await free(day, sB)) && !(await free(day, sC)));
    const e1 = await rejects(api.rescheduleAppointment(Bk.id, day, sA)); check("a una hora ocupada: slot_taken", e1 instanceof HoApiError && e1.code === "slot_taken");
    const sat = (() => { const d = new Date(day + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + ((6 - d.getUTCDay() + 7) % 7 || 7)); return d.toISOString().slice(0, 10); })();
    const e2 = await rejects(api.rescheduleAppointment(Bk.id, sat, "10:00")); check("a un día sin atención (sábado): slot_taken", e2 instanceof HoApiError && e2.code === "slot_taken");
    check("la BASE rechaza una doble reserva aunque se evada la validación (23505)", (await db.from("appointments").update({ slot_time: sA }).eq("id", Bk.id)).error?.code === "23505");

    section("8. Bloquear y desbloquear (hora y día)");
    await api.blockSlot(day, sD);
    const bl = (await svc.from("time_blocks").select("id,created_by").eq("slot_date", day).eq("slot_time", sD)).data ?? []; bl.forEach((b) => created.blocks.push(b.id));
    check("bloquear: 1 fila con created_by = el staff y la hora desaparece de la web pública", bl.length === 1 && !!bl[0].created_by && !(await free(day, sD)) === true);
    await api.blockSlot(day, sD); check("bloquear dos veces no duplica", ((await svc.from("time_blocks").select("id").eq("slot_date", day).eq("slot_time", sD)).data ?? []).length === 1);
    const e3 = await rejects(api.rescheduleAppointment(Bk.id, day, sD)); check("cambiar hora a una bloqueada: slot_taken", e3 instanceof HoApiError && e3.code === "slot_taken");
    const raw2 = await db.from("appointments").update({ slot_time: sD }).eq("id", Bk.id); check("la BASE rechaza mover una cita a una hora bloqueada (trigger)", !!raw2.error && /bloqueada/i.test(raw2.error.message));
    await api.unblock(bl[0].id); check("desbloquear elimina la fila y la hora reaparece", ((await svc.from("time_blocks").select("id").eq("id", bl[0].id)).data ?? []).length === 0 && (await free(day, sD)));
    await api.blockSlot(day2, null); const bd = (await svc.from("time_blocks").select("id").eq("slot_date", day2).is("slot_time", null)).data ?? []; bd.forEach((b) => created.blocks.push(b.id));
    const avDay2 = (await (await http(`/api/availability?qa=${Date.now()}`, { ip: fakeIp(71) })).json()).availability;
    check("bloquear un día completo lo quita de la web pública", bd.length === 1 && !(day2 in avDay2));
    await api.unblock(bd[0].id); check("desbloquear el día lo devuelve", day2 in (await (await http(`/api/availability?qa=${Date.now()}`, { ip: fakeIp(72) })).json()).availability);

    section("9. Cotizaciones: lectura y estados");
    const cu = (await svc.from("customers").upsert({ name: "TEST QA Cotización", phone: PHONES[2] }, { onConflict: "phone" }).select("id").single()).data!;
    const qid = crypto.randomUUID(); const qcode = "HO-CQ" + Math.random().toString(36).slice(2, 6).toUpperCase();
    const qi = await svc.from("quotes").insert({ id: qid, code: qcode, service_id: "reparaciones", customer_id: cu.id, vehicle_brand: "TEST", vehicle_model: "QA", description: "QA automática (TEST): ruido al frenar" }); created.quoteIds.push(qid);
    check("cotización TEST creada", !qi.error);
    const qs = (await fetchAdminSnapshot(db)).quotes.find((q) => q.code === qcode)!;
    check("el Admin la ve como 'nueva' con su cliente y auto", qs?.status === "nueva" && qs.customer.name === "TEST QA Cotización");
    // Requiere las migraciones 0008 y 0009 (admin_quote_step). Cada paso lo hace la sesión de staff; la persona sale de la sesión.
    for (const [act, st] of [["review", "en_revision"], ["respond", "respondida"], ["confirm", "confirmada"], ["unconfirm", "respondida"], ["reopen", "en_revision"], ["unreview", "nueva"]] as const) { await api.quoteStep(qs.id, act); check(`estado de cotización ${act} -> ${st} persiste`, (await svc.from("quotes").select("status").eq("id", qid).single()).data?.status === st); }
  } finally {
    section("Limpieza: solo lo creado por esta suite");
    for (const id of created.blocks) await svc.from("time_blocks").delete().eq("id", id);
    if (created.quoteIds.length) await svc.from("quotes").delete().in("id", created.quoteIds);
    if (created.codes.length) await svc.from("appointments").delete().in("code", created.codes);
    await svc.from("vehicles").delete().in("plate", PLATES);
    await svc.from("customers").delete().in("phone", PHONES);
    check("las demás reservas quedaron idénticas (id, estado, hora y updated_at)", (await others()) === before);
  }
}
const uuidZero = "00000000-0000-0000-0000-000000000000";
