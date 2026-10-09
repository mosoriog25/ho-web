// Cotizaciones manuales + avisos push, SIN tocar Supabase: validación, migración 0008 en un Postgres LOCAL (PGlite), permisos (RLS),
// eventos, idempotencia, y el despachador real (src/lib/server/push.ts) con un emisor SIMULADO (no hay recepción real aquí).
//   npm i --no-save @electric-sql/pglite
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { check, section, skip } from "../lib.mts";
import { cleanManualQuote, parseAmount, type ManualQuoteInput } from "../../../src/lib/manual-quote.ts";
import { parseManualQuoteBody } from "../../../src/lib/server/admin-quotes.ts";
import { dispatchPush, MAX_ATTEMPTS, sendTestPush, type PushPayload, type Sender } from "../../../src/lib/server/push.ts";

const ROOT = resolve(import.meta.dirname, "../../..");
const sql = (rel: string) => readFileSync(resolve(ROOT, rel), "utf8");
const MIGRATIONS = ["0001_ho_core", "0002_storage", "0003_create_appointment", "0004_create_quote", "0005_rate_limits", "0006_assignee", "0007_staff_pin", "0008_manual_quotes_push"].map((m) => `supabase/migrations/${m}.sql`);
const DIEGO = "11111111-1111-1111-1111-111111111111";
const MARTIN = "22222222-2222-2222-2222-222222222222";
const OUT = "33333333-3333-3333-3333-333333333333"; // autenticado pero NO está en staff
const base: ManualQuoteInput = { serviceId: "otro", name: "Rosa Muñoz", phone: "9 8765 4321", email: "", plate: "", brand: "", model: "", year: "", description: "", source: "whatsapp", assignedTo: "", note: "", amount: "" };

export async function run() {
  section("Validación del formulario (solo nombre y teléfono son obligatorios)");
  const min = cleanManualQuote(base);
  check("consulta mínima (nombre + teléfono) es válida", min.ok && min.value.phone === "56987654321" && min.value.plate === null && min.value.amount === null && min.value.description === "");
  check("sin nombre o sin teléfono se rechaza con mensaje claro", ((r) => !r.ok && !!r.fields.name && !!r.fields.phone)(cleanManualQuote({ ...base, name: "", phone: "" })));
  check("teléfono corto o con letras se rechaza", !cleanManualQuote({ ...base, phone: "123" }).ok && !cleanManualQuote({ ...base, phone: "abc" }).ok);
  check("patente opcional pero, si se escribe, debe ser válida", cleanManualQuote({ ...base, plate: "bb-cd 12" }).ok && !cleanManualQuote({ ...base, plate: "123" }).ok);
  check("marca/modelo/año incompletos son válidos; año absurdo no", cleanManualQuote({ ...base, plate: "BBCD12" }).ok && !cleanManualQuote({ ...base, year: "1800" }).ok && !cleanManualQuote({ ...base, brand: "A" }).ok);
  check("monto en pesos: '$ 120.000' = 120000; texto o negativo no", parseAmount("$ 120.000") === 120000 && parseAmount("") === null && Number.isNaN(parseAmount("12,5")) && Number.isNaN(parseAmount("-5")) && !cleanManualQuote({ ...base, amount: "mucho" }).ok);
  check("origen inválido y servicio inexistente se rechazan", !cleanManualQuote({ ...base, source: "tiktok" as never }).ok && !cleanManualQuote({ ...base, serviceId: "inventado" }).ok);
  const body = (o: object) => parseManualQuoteBody({ ...base, quoteId: crypto.randomUUID(), paths: [], ...o }, { create: true });
  check("el servidor valida igual (cuerpo no confiable)", body({}).ok && !body({ quoteId: "x" }).ok && !body({ phone: { a: 1 } }).ok && !body({ source: "web" }).ok && !body({ assignedTo: "Diego" }).ok && body({ assignedTo: "11111111-1111-1111-1111-111111111111" }).ok && !body({ paths: ["quotes/otra/x.jpg"] }).ok);
  check("el servidor acepta cotizaciones de la web en la edición (source web)", parseManualQuoteBody({ ...base, source: "web" }, { create: false }).ok);

  let PGlite: any;
  try { ({ PGlite } = await import("@electric-sql/pglite" as string)); } catch { return skip("falta PGlite: ejecuta  npm i --no-save @electric-sql/pglite"); }
  const db = new PGlite();
  await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth; create table auth.users(id uuid primary key);
    create table auth.sessions(id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
    create schema storage; create table storage.buckets(id text primary key,name text,public bool,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text); alter table storage.objects enable row level security;
    grant usage on schema public, auth to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`);
  for (const m of MIGRATIONS.slice(0, 7)) await db.exec(sql(m));
  // Datos existentes ANTES de 0008: una cotización y una solicitud de la web (compatibilidad hacia atrás).
  await db.exec(`insert into auth.users values ('${DIEGO}'),('${MARTIN}'),('${OUT}');
    insert into staff values ('${DIEGO}','diego@x.cl','Diego'),('${MARTIN}','martin@x.cl','Martin');
    insert into staff_pins(user_id,pin_hash) values ('${DIEGO}','scrypt$16384$8$1$aaaa$bbbb'),('${MARTIN}','scrypt$16384$8$1$aaaa$bbbb');`);
  const as = async (role: string, q: string, params: unknown[] = [], uid = "") => {
    await db.exec(`set request.uid = '${uid}'; set role ${role}`);
    try { const r = await db.query(q, params); await db.exec("reset role"); return { rows: r.rows as any[] }; } catch (e) { await db.exec("reset role"); return { err: (e as Error).message, rows: [] as any[] }; }
  };
  await as("service_role", "select create_quote_request($1,'HO-CAAA','reparaciones','Cliente Web','56911112222','BBCD12','Mazda','3','Se cae el aceite',array[]::text[])", [crypto.randomUUID()]);

  section("Migración 0008 en Postgres local");
  check("se aplica sobre una base con datos", await db.exec(sql(MIGRATIONS[7])).then(() => true, (e: Error) => (console.log(e.message), false)));
  check("se repite sin error (idempotente)", await db.exec(sql(MIGRATIONS[7])).then(() => true, () => false));
  check("lo existente queda como 'web' y sin evento retroactivo", (await db.query("select source from quotes")).rows.every((r: any) => r.source === "web") && (await db.query("select count(*)::int n from push_events")).rows[0].n === 0);

  section("Cotización registrada a mano (SQL, con la sesión de la persona)");
  const create = (id: string, over: Record<string, unknown> = {}, uid = DIEGO, role = "authenticated") => {
    const a = { id, code: "HO-C" + id.slice(0, 4).toUpperCase(), svc: "otro", name: "Rosa Muñoz", phone: "56987654321", email: null, plate: null, brand: null, model: null, year: null, desc: "", src: "whatsapp", assigned: null, note: null, amount: null, paths: [] as string[], ...over };
    return as(role, "select * from admin_create_quote($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)", [a.id, a.code, a.svc, a.name, a.phone, a.email, a.plate, a.brand, a.model, a.year, a.desc, a.src, a.assigned, a.note, a.amount, a.paths], uid);
  };
  const q1 = crypto.randomUUID();
  const r1 = await create(q1);
  check("registra con datos incompletos (sin auto, descripción ni servicio)", !r1.err && r1.rows[0].was_created === true);
  const row = (await db.query("select * from quotes where id = $1", [q1])).rows[0];
  check("queda con origen, quién la registró y estado 'nueva'", row.source === "whatsapp" && row.created_by === DIEGO && row.status === "nueva" && row.vehicle_brand === null && row.description === "");
  check("crea el evento de aviso (el mismo que la web) con ruta al detalle", (await db.query("select kind, url, status from push_events where entity_id = $1", [q1])).rows.map((r: any) => `${r.kind} ${r.url} ${r.status}`).join() === `quote /admin/cotizaciones/${q1} pending`);
  const r2 = await create(q1);
  check("doble toque / reintento con el mismo id: misma cotización, sin duplicar", !r2.err && r2.rows[0].was_created === false && (await db.query("select count(*)::int n from quotes where id=$1", [q1])).rows[0].n === 1 && (await db.query("select count(*)::int n from push_events where entity_id=$1", [q1])).rows[0].n === 1);
  const q2 = crypto.randomUUID();
  const r3 = await create(q2, { name: "Otro Nombre", phone: "56987654321", email: "rosa@x.cl", plate: "KKLL12", brand: "Kia", model: "Rio", year: 2019, desc: "Frenos", amount: 85000, assigned: MARTIN, paths: [`quotes/${q2}/${crypto.randomUUID()}.jpg`] });
  check("mismo teléfono = mismo cliente (no se duplica ni se pisa el nombre; se completa el correo)", !r3.err && (await db.query("select count(*)::int n from customers where phone='56987654321'")).rows[0].n === 1 && (await db.query("select name, email from customers where phone='56987654321'")).rows[0].name === "Rosa Muñoz" && (await db.query("select email from customers where phone='56987654321'")).rows[0].email === "rosa@x.cl");
  check("con auto completo crea su vehículo y guarda monto, responsable y foto", (await db.query("select count(*)::int n from vehicles where plate='KKLL12'")).rows[0].n === 1 && (await db.query("select estimated_amount, assigned_to from quotes where id=$1", [q2])).rows[0].estimated_amount === 85000 && (await db.query("select count(*)::int n from quote_photos where quote_id=$1", [q2])).rows[0].n === 1);

  const failId = crypto.randomUUID();
  const before = (await db.query("select count(*)::int n from push_events")).rows[0].n;
  const bad = await create(failId, { phone: "56900000001", paths: ["quotes/otra-carpeta/x.jpg"] });
  check("si el guardado falla (ruta de foto ajena) no queda nada y NO hay evento de aviso", !!bad.err && (await db.query("select count(*)::int n from quotes where id=$1", [failId])).rows[0].n === 0 && (await db.query("select count(*)::int n from customers where phone='56900000001'")).rows[0].n === 0 && (await db.query("select count(*)::int n from push_events")).rows[0].n === before);
  check("la base rechaza más de 4 fotos", !!(await create(crypto.randomUUID(), { paths: Array.from({ length: 5 }, () => "x") })).err);

  section("Permisos (autorización en la base)");
  check("una persona autenticada que NO es staff no puede registrar", /forbidden|row-level/i.test((await create(crypto.randomUUID(), {}, OUT)).err ?? ""));
  check("anon no puede ejecutar la función", !!(await create(crypto.randomUUID(), {}, "", "anon")).err);
  check("origen 'web' no se puede usar a mano", !!(await create(crypto.randomUUID(), { src: "web" })).err);
  check("un responsable inexistente se rechaza", !!(await create(crypto.randomUUID(), { assigned: crypto.randomUUID() })).err);
  for (const t of ["push_events", "push_deliveries"]) check(`${t}: ni staff ni anon pueden leerla`, !!(await as("authenticated", `select * from ${t}`, [], DIEGO)).err && !!(await as("anon", `select * from ${t}`)).err);

  section("Editar después");
  const upd = (id: string, over: Record<string, unknown> = {}, uid = DIEGO) => {
    const a = { svc: "reparaciones", name: "Rosa Muñoz", phone: "56987654321", email: "rosa@x.cl", plate: "KKLL12", brand: "Kia", model: "Rio", year: 2019, desc: "Frenos y aceite", src: "whatsapp", assigned: DIEGO, note: "Llamar mañana", amount: 90000, ...over };
    return as("authenticated", "select admin_update_quote($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)", [id, a.svc, a.name, a.phone, a.email, a.plate, a.brand, a.model, a.year, a.desc, a.src, a.assigned, a.note, a.amount], uid);
  };
  check("completa y corrige datos", !(await upd(q1)).err && (await db.query("select service_id, description, estimated_amount, internal_note, assigned_to from quotes where id=$1", [q1])).rows[0].estimated_amount === 90000);
  check("editar no crea otro evento de aviso", (await db.query("select count(*)::int n from push_events where entity_id=$1", [q1])).rows[0].n === 1);
  check("cambiar el teléfono mueve la cotización al cliente de ese número", !(await upd(q1, { phone: "56955554444", name: "Rosa M." })).err && (await db.query("select c.phone from quotes q join customers c on c.id=q.customer_id where q.id=$1", [q1])).rows[0].phone === "56955554444");
  check("persona fuera de staff no edita; cotización inexistente da error", !!(await upd(q1, {}, OUT)).err && !!(await upd(crypto.randomUUID())).err);
  const webId = (await db.query("select id from quotes where source='web'")).rows[0].id;
  check("una cotización de la web se puede completar pero sigue siendo 'web'", !(await upd(webId, { src: "otro" })).err && (await db.query("select source from quotes where id=$1", [webId])).rows[0].source === "web");

  section("Eventos de la web y solicitudes");
  await as("service_role", "select create_quote_request($1,'HO-CBBB','reparaciones','Cliente Web 2','56922223333',null,'Fiat','Uno','Ruido',array[]::text[])", [crypto.randomUUID()]);
  check("una cotización de la web crea su evento", (await db.query("select count(*)::int n from push_events where kind='quote'")).rows[0].n === 3);
  await as("service_role", "select create_appointment_request('HO-SAAA','mantencion','Cliente Cita','56933334444',null,'TTYY11','Ford','Ka',2015,'2099-01-05','10:00','')");
  const ap = (await db.query("select e.url, a.id from push_events e join appointments a on a.id=e.entity_id where e.kind='appointment'")).rows[0];
  check("una solicitud de servicio crea su evento con ruta a la solicitud", ap && ap.url === `/admin/solicitud/${ap.id}`);

  section("Suscripciones: privacidad");
  const sub = (uid: string, n: number, extra = "") => db.query("insert into push_subscriptions(user_id,endpoint,p256dh,auth,user_agent) values ($1,$2,'pk','au',$3) returning id", [uid, `https://push.example/${n}${extra}`, "iPhone"]);
  // Se crean DESPUÉS de los eventos de arriba: no deben recibirlos (sin avisos retroactivos).
  const late = (await sub(DIEGO, 0)).rows[0].id;
  await db.exec("update push_events set status='done'"); // cierra lo anterior para aislar las pruebas
  check("la persona solo ve sus dispositivos, sin las claves de cifrado", (await as("authenticated", "select count(*)::int n from push_subscriptions", [], DIEGO)).rows[0].n === 1 && (await as("authenticated", "select count(*)::int n from push_subscriptions", [], MARTIN)).rows[0].n === 0 && !!(await as("authenticated", "select p256dh from push_subscriptions", [], DIEGO)).err);
  check("nadie (ni staff) puede escribir suscripciones desde el navegador; anon tampoco lee", !!(await as("authenticated", "insert into push_subscriptions(user_id,endpoint,p256dh,auth) values ($1,'https://x/1','a','b')", [DIEGO], DIEGO)).err && !!(await as("authenticated", "delete from push_subscriptions", [], DIEGO)).err && !!(await as("anon", "select * from push_subscriptions")).err);
  check("el endpoint debe ser https", !!(await db.query("insert into push_subscriptions(user_id,endpoint,p256dh,auth) values ($1,'http://x','a','b')", [DIEGO]).then(() => null, (e: Error) => e.message)));
  await db.exec("delete from push_subscriptions");

  section("Despachador (emisor simulado, no es recepción real)");
  const fake = {
    rpc: async (fn: string, a: Record<string, unknown>) => {
      const keys = Object.keys(a);
      const r = await as("service_role", `select * from ${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(",")})`, keys.map((k) => a[k]));
      if (r.err) return { data: null, error: { message: r.err } };
      return { data: fn === "push_finish_event" ? Object.values(r.rows[0])[0] : fn === "push_record_delivery" ? null : r.rows, error: null };
    },
    from: (_t: string) => ({
      delete: () => ({ eq: async (_c: string, v: string) => { await db.query("delete from push_subscriptions where id=$1", [v]); return { error: null }; } }),
      select: () => ({ eq: async (_c: string, v: string) => ({ data: (await db.query("select id, endpoint, p256dh, auth from push_subscriptions where user_id=$1", [v])).rows, error: null }) }),
    }),
  } as any;
  const log: { endpoint: string; payload: PushPayload }[] = [];
  const sender = (rules: Record<string, number> = {}): Sender => async (t, payload) => {
    log.push({ endpoint: t.endpoint, payload });
    const st = rules[t.endpoint.split("/").pop()!] ?? 201;
    return st < 300 ? { ok: true } : { ok: false, status: st, gone: st === 404 || st === 410 };
  };
  const mkEvent = async (kind: string, wait = 0) => {
    const id = crypto.randomUUID();
    await db.query("insert into push_events(id, kind, entity_id, url, created_at) values ($2,$1,$2,$3, now() + make_interval(secs => $4))", [kind, id, `/admin/${kind === "quote" ? "cotizaciones" : "solicitud"}/${id}`, wait]);
    return id;
  };
  await db.exec("delete from push_events");
  const oldEvent = await mkEvent("quote", -60);
  const dA = (await sub(DIEGO, 1, "-iphone")).rows[0].id, dB = (await sub(DIEGO, 2, "-android")).rows[0].id, mC = (await sub(MARTIN, 3, "-pc")).rows[0].id;
  await db.query("update push_subscriptions set created_at = now() - interval '30 seconds'"); // posteriores al evento viejo, anteriores al nuevo
  const ev1 = await mkEvent("quote", -5);
  const sum = await dispatchPush(fake, sender());
  check("avisa a TODOS los dispositivos con acceso vigente (varios dispositivos y personas)", sum.sent === 3 && log.length === 3 && new Set(log.map((l) => l.endpoint)).size === 3, JSON.stringify(sum));
  check("no avisa retroactivamente: el evento anterior a los dispositivos no se envió", !log.some((l) => l.payload.url.includes(oldEvent)) && (await db.query("select count(*)::int n from push_deliveries where event_id=$1", [oldEvent])).rows[0].n === 0);
  const p = log[0].payload;
  check("mensaje genérico y breve; sin nombres, teléfonos ni patentes", p.title === "nueva cotizacion, aweonao" && Object.keys(p).sort().join() === "body,tag,title,url" && !/Rosa|Cliente|KKLL|BBCD|\+?56\d{9}/i.test(p.title + p.body) && p.url === `/admin/cotizaciones/${ev1}`);
  check("el evento queda 'done' y cada entrega 'sent'", (await db.query("select status from push_events where id=$1", [ev1])).rows[0].status === "done" && (await db.query("select count(*)::int n from push_deliveries where event_id=$1 and status='sent'", [ev1])).rows[0].n === 3);
  log.length = 0;
  check("repetir el despacho no vuelve a enviar (sin duplicados)", (await dispatchPush(fake, sender())).sent === 0 && log.length === 0);
  check("el título de cotización cabe completo en una notificación (corto, sin saltos)", p.title.length <= 40 && !/\n/.test(p.title) && p.body === "Toca para verla.");
  const evA = await mkEvent("appointment", -5);
  await dispatchPush(fake, sender());
  check("una solicitud de servicio usa su propio texto y su ruta", log.length === 3 && log[0].payload.title === "Nueva solicitud de servicio en H&O" && log[0].payload.url === `/admin/solicitud/${evA}`);
  log.length = 0;

  const evR = await mkEvent("quote", -5);
  const s2 = await dispatchPush(fake, sender({ "2-android": 503 }));
  check("un fallo transitorio (503) deja el evento pendiente para reintentar; los otros dispositivos sí recibieron", s2.sent === 2 && s2.retry === 1 && (await db.query("select status, attempts from push_events where id=$1", [evR])).rows[0].status === "pending");
  log.length = 0;
  check("antes de que toque el reintento no se envía nada (espera creciente)", (await dispatchPush(fake, sender())).events === 0);
  await db.query("update push_events set next_attempt_at = now() - interval '1 second' where id=$1", [evR]);
  const s3 = await dispatchPush(fake, sender());
  check("el reintento solo reenvía al dispositivo que faltó (sin duplicar a los demás) y cierra el evento", s3.sent === 1 && log.length === 1 && log[0].endpoint.endsWith("2-android") && (await db.query("select status from push_events where id=$1", [evR])).rows[0].status === "done");
  log.length = 0;

  const evG = await mkEvent("quote", -5);
  const s4 = await dispatchPush(fake, sender({ "2-android": 410, "1-iphone": 404 }));
  check("suscripciones caducadas (404/410) se eliminan; el resto recibe", s4.removed === 2 && s4.sent === 1 && (await db.query("select count(*)::int n from push_subscriptions")).rows[0].n === 1);
  const dB2 = (await sub(DIEGO, 4, "-b2")).rows[0].id; void dA; void dB; void dB2; void mC;
  await db.query("update push_subscriptions set created_at = now() - interval '1 hour'");

  const evF = await mkEvent("quote", -5);
  for (let i = 1; i <= MAX_ATTEMPTS + 1; i++) {
    await db.query("update push_events set next_attempt_at = now() - interval '1 second', locked_until = null where id=$1 and status='pending'", [evF]);
    await dispatchPush(fake, sender({ "4-b2": 500 }));
  }
  check(`tras ${MAX_ATTEMPTS} intentos fallidos el evento queda 'failed' y no reintenta para siempre`, (await db.query("select status, attempts from push_events where id=$1", [evF])).rows[0].status === "failed");
  void evG;

  const evL = await mkEvent("quote", -5);
  const c1 = await as("service_role", "select count(*)::int n from claim_push_events(10, 90)");
  const c2 = await as("service_role", "select count(*)::int n from claim_push_events(10, 90)");
  check("dos despachos a la vez no toman el mismo evento (arrendamiento)", c1.rows[0].n >= 1 && c2.rows[0].n === 0);
  await db.query("update push_events set status='done' where id=$1", [evL]);

  section("Revocación, cierre de sesión y acceso");
  const evV = await mkEvent("quote", -5);
  await db.query("update staff_pins set revoked_at = now() where user_id=$1", [MARTIN]);
  check("revocar el acceso de una persona borra sus dispositivos", (await db.query("select count(*)::int n from push_subscriptions where user_id=$1", [MARTIN])).rows[0].n === 0);
  log.length = 0;
  await dispatchPush(fake, sender());
  check("la persona revocada ya no recibe avisos; las demás sí", log.length >= 1 && log.every((l) => l.endpoint.includes("-b2")) && !!evV);
  await db.query("delete from staff where user_id=$1", [DIEGO]);
  check("quitar a alguien de staff borra sus dispositivos", (await db.query("select count(*)::int n from push_subscriptions")).rows[0].n === 0);
  log.length = 0;
  await db.query("insert into staff values ($1,'diego@x.cl','Diego')", [DIEGO]);
  await sub(DIEGO, 9, "-nopin");
  await db.query("update push_subscriptions set created_at = now() - interval '1 hour'");
  await db.query("delete from staff_pins where user_id=$1", [DIEGO]);
  await mkEvent("quote", -5);
  await dispatchPush(fake, sender());
  check("sin PIN activo no se envía aunque exista el dispositivo", log.length === 0);

  section("Prueba de aviso y sin configuración");
  await db.query("insert into staff_pins(user_id,pin_hash) values ($1,'scrypt$16384$8$1$aaaa$bbbb') on conflict (user_id) do update set revoked_at=null", [DIEGO]);
  log.length = 0;
  const t = await sendTestPush(fake, DIEGO, sender({ "9-nopin": 410 }));
  check("'Probar' envía solo a los dispositivos de esa persona y elimina los caducados", t.removed === 1 && log.length === 1 && log[0].payload.title === "Prueba de avisos de H&O");
  delete process.env.VAPID_PUBLIC_KEY; delete process.env.VAPID_PRIVATE_KEY;
  await mkEvent("quote", -5);
  const none = await dispatchPush(fake);
  check("sin claves VAPID no se envía nada y los eventos esperan (no se pierden)", none.events === 0 && none.sent === 0 && (await db.query("select count(*)::int n from push_events where status='pending'")).rows[0].n >= 1);
  const boom = { rpc: async () => { throw new Error("base caída"); } } as any;
  check("si la base falla, el despachador no lanza (no rompe la petición que lo llamó)", await dispatchPush(boom, sender()).then(() => true, () => false));
}
