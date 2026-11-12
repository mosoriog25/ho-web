// Agenda de Atenciones contra Supabase REAL, con el código REAL del Admin (createLiveAdminApi / fetchAdminSnapshot) y una sesión de staff
// verdadera (RLS). Requiere que la migración 0007 YA esté aplicada (si no, se salta). REQUIERE --allow-writes --allow-auth-links:
// genera UN enlace de acceso para la cuenta de staff de PRUEBA indicada en QA_STAFF_EMAIL SIN enviar correo (ver el aviso de admin-e2e sobre enlaces).
// Crea 2 cotizaciones TEST y sus atenciones, y al terminar elimina SOLO lo que creó (atenciones primero: la FK a quotes es RESTRICT).
// Comprueba además que la web pública responde igual. No toca ninguna otra fila.
import { createLiveAdminApi, fetchAdminSnapshot } from "@/lib/data/live-admin";
import { addMinutesIso, isoToWall, wallToIso } from "@/lib/attention-time";
import { HoApiError } from "@/lib/data/types";
import { anonClient, check, fakeIp, http, isLive, section, serviceClient, skip } from "../lib.mts";

const PHONES = ["56955509301", "56955509302"];

export async function run() {
  if (!(await isLive())) return skip("el servidor no está en modo live");
  const svc = serviceClient();
  const probe = await svc.from("attentions").select("id").limit(1);
  if (probe.error) return skip(`la tabla attentions no existe todavía (migración 0007 sin aplicar): ${probe.error.code}`);

  const created = { quoteIds: [] as string[], customerIds: [] as string[] };
  const snapshotOthers = async () => JSON.stringify(((await svc.from("attentions").select("id,status,start_at,updated_at").not("quote_id", "in", `(${created.quoteIds.map((i) => `"${i}"`).join(",") || '"00000000-0000-0000-0000-000000000000"'})`).order("id")).data ?? []));
  const rejects = async (p: Promise<unknown>) => { try { await p; return null; } catch (e) { return e as Error; } };
  const taken = (await svc.from("customers").select("id").in("phone", PHONES)).data ?? [];
  if (taken.length) return skip("los teléfonos TEST ya existen en customers: no se toca nada (revisar a mano)");
  const before = await snapshotOthers();
  const publicBefore = await Promise.all(["/", "/agendar", "/cotizar"].map(async (p) => (await http(p, { ip: fakeIp(80) })).status));
  try {
    section("0. Sesión de staff real (sin enviar correo)");
    // Solo una cuenta de staff EXCLUSIVA de pruebas (QA_STAFF_EMAIL en .env.local). Nunca se usa la de una persona real.
    const qaEmail = process.env.QA_STAFF_EMAIL;
    if (!qaEmail) return skip("falta QA_STAFF_EMAIL (correo de una cuenta de staff exclusiva para pruebas) en .env.local");
    const staffRow = (await svc.from("staff").select("user_id,email,display_name").eq("email", qaEmail).maybeSingle()).data;
    if (!staffRow) return skip("QA_STAFF_EMAIL no corresponde a ninguna fila de public.staff");
    const link = await svc.auth.admin.generateLink({ type: "magiclink", email: staffRow.email });
    const db = anonClient();
    const ver = await db.auth.verifyOtp({ token_hash: link.data?.properties?.hashed_token ?? "", type: "magiclink" });
    check("sesión de staff activa", !link.error && !ver.error && !!ver.data.session);
    if (!ver.data?.session) return;

    section("1. Cotizaciones TEST");
    const mkQuote = async (i: number) => {
      const cu = (await svc.from("customers").insert({ name: `TEST QA Agenda ${i}`, phone: PHONES[i - 1] }).select("id").single()).data!; // insert, nunca upsert: no puede pisar a un cliente real
      created.customerIds.push(cu.id);
      const id = crypto.randomUUID();
      const r = await svc.from("quotes").insert({ id, code: "HO-AG" + Math.random().toString(36).slice(2, 6).toUpperCase(), service_id: "reparaciones", customer_id: cu.id, vehicle_brand: "TEST", vehicle_model: "QA", vehicle_plate: `TSTA0${i}`, description: "QA automática (TEST): agenda de atenciones" });
      if (!r.error) created.quoteIds.push(id);
      return { id, error: r.error };
    };
    const [Q1, Q2] = [await mkQuote(1), await mkQuote(2)];
    check("2 cotizaciones TEST creadas", !Q1.error && !Q2.error);
    const snap0 = await fetchAdminSnapshot(db);
    check("el Admin ve la tabla (attentionsReady) y las cotizaciones", snap0.attentionsReady === true && snap0.quotes.some((q) => q.id === Q1.id));

    const api = createLiveAdminApi({ db: () => db, snapshot: async () => fetchAdminSnapshot(db), after: async () => {} });
    const row = async (id: string) => (await svc.from("attentions").select("*").eq("id", id).single()).data!;
    const rowsOf = async (qid: string) => (await svc.from("attentions").select("*").eq("quote_id", qid).order("created_at")).data ?? [];

    section("2. Crear (Agendar atención)");
    const start = wallToIso("2030-06-18", "10:00"); // invierno en Chile: -04
    await api.createAttention({ quoteId: Q1.id, startAt: start, endAt: addMinutesIso(start, 90), notes: "TEST QA nota" });
    const [A1] = await rowsOf(Q1.id);
    check("persiste vinculada a la cotización, 'pendiente', con inicio/fin/nota y creada por el staff", !!A1 && A1.status === "pendiente" && A1.quote_id === Q1.id && A1.notes === "TEST QA nota" && Date.parse(A1.end_at) - Date.parse(A1.start_at) === 90 * 60000 && A1.created_by === staffRow.user_id);
    check("la hora guardada es 14:00 UTC y el Admin la ve como 10:00 de Chile", new Date(A1.start_at).toISOString() === "2030-06-18T14:00:00.000Z" && isoToWall(A1.start_at).time === "10:00");
    const dup = await rejects(api.createAttention({ quoteId: Q1.id, startAt: start, endAt: addMinutesIso(start, 60) }));
    check("segunda atención vigente de la misma cotización: already_scheduled, sin duplicar", dup instanceof HoApiError && dup.code === "already_scheduled" && (await rowsOf(Q1.id)).length === 1);

    section("3. Lectura del Admin");
    const snap1 = await fetchAdminSnapshot(db);
    const seen = snap1.attentions.find((a) => a.id === A1.id);
    check("aparece en el snapshot con los campos correctos", seen?.quoteId === Q1.id && seen.status === "pendiente" && seen.notes === "TEST QA nota" && seen.startAt.length > 0);

    section("4. Reprogramar y control de concurrencia (otra sesión)");
    const s2 = wallToIso("2030-06-19", "15:30");
    await api.updateAttention(A1.id, { startAt: s2, endAt: addMinutesIso(s2, 60), notes: "TEST QA reprogramada" }, A1.updated_at);
    const A1b = await row(A1.id);
    check("reprogramar persiste y cambia updated_at", new Date(A1b.start_at).toISOString() === "2030-06-19T19:30:00.000Z" && A1b.notes === "TEST QA reprogramada" && A1b.updated_at !== A1.updated_at);
    const stale = await rejects(api.setAttentionStatus(A1.id, "confirmada", A1.updated_at)); // updated_at viejo
    check("un cambio con datos desactualizados falla con 'conflict' y NO pisa", stale instanceof HoApiError && stale.code === "conflict" && (await row(A1.id)).status === "pendiente");

    section("5. Estados y cancelación");
    let cur = A1b.updated_at as string;
    for (const st of ["confirmada", "en_proceso", "finalizada"] as const) { await api.setAttentionStatus(A1.id, st, cur); const r = await row(A1.id); cur = r.updated_at; check(`estado -> ${st} persiste`, r.status === st); }
    await api.setAttentionStatus(A1.id, "cancelada", cur);
    check("cancelar conserva la fila (historial)", (await row(A1.id)).status === "cancelada" && (await rowsOf(Q1.id)).length === 1);
    await api.createAttention({ quoteId: Q1.id, startAt: s2, endAt: addMinutesIso(s2, 60) });
    check("tras cancelar se puede agendar de nuevo (2 filas, 1 vigente)", (await rowsOf(Q1.id)).length === 2 && (await rowsOf(Q1.id)).filter((r) => r.status !== "cancelada").length === 1);

    section("6. Horas simultáneas");
    await api.createAttention({ quoteId: Q2.id, startAt: s2, endAt: addMinutesIso(s2, 60) });
    check("otra cotización a la MISMA hora: permitido", (await rowsOf(Q2.id)).length === 1);

    section("7. Permisos y protección del historial");
    const anon = anonClient();
    check("anon no puede leer ni crear atenciones", ((await anon.from("attentions").select("id").limit(1)).data ?? []).length === 0 && !!(await anon.from("attentions").insert({ quote_id: Q1.id, start_at: s2, end_at: addMinutesIso(s2, 60), status: "cancelada" })).error);
    const before2 = (await rowsOf(Q2.id)).length;
    const del = await db.from("attentions").delete().eq("quote_id", Q2.id).select("id");
    check("el staff NO puede borrar atenciones desde el cliente", (!!del.error || (del.data ?? []).length === 0) && (await rowsOf(Q2.id)).length === before2);
    const delQ = await db.from("quotes").delete().eq("id", Q1.id).select("id");
    check("borrar una cotización con atenciones es rechazado (RESTRICT) y la cotización sigue", (!!delQ.error || (delQ.data ?? []).length === 0) && ((await svc.from("quotes").select("id").eq("id", Q1.id)).data ?? []).length === 1);

    section("8. La web pública sigue igual");
    const publicAfter = await Promise.all(["/", "/agendar", "/cotizar"].map(async (p) => (await http(p, { ip: fakeIp(81) })).status));
    const av = await http(`/api/availability?qa=${Date.now()}`, { ip: fakeIp(82) });
    const avBody = await av.text();
    check("/, /agendar y /cotizar responden igual que antes", publicAfter.join() === publicBefore.join(), publicAfter.join());
    check("/api/availability sigue respondiendo y no expone atenciones", av.status === 200 && !/attention|atenci/i.test(avBody));
  } finally {
    section("Limpieza: solo lo creado por esta suite");
    if (created.quoteIds.length) {
      await svc.from("attentions").delete().in("quote_id", created.quoteIds); // primero las atenciones (RESTRICT)
      await svc.from("quotes").delete().in("id", created.quoteIds);
    }
    if (created.customerIds.length) await svc.from("customers").delete().in("id", created.customerIds); // solo los creados aquí
    check("las demás atenciones quedaron idénticas", (await snapshotOthers()) === before);
    check("no quedó ninguna cotización ni atención TEST", ((await svc.from("quotes").select("id").in("id", created.quoteIds)).data ?? []).length === 0);
  }
}
