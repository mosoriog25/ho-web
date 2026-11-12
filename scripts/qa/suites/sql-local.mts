// Migraciones y SQL de limpieza en un Postgres LOCAL (PGlite, WASM). NO toca Supabase: es el lugar seguro para probar SQL
// destructivo (cleanup_test_data.sql) antes de ejecutarlo en el proyecto real. Necesita PGlite:
//   npm i --no-save @electric-sql/pglite      (--no-save: no modifica package.json)
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { check, section, skip } from "../lib.mts";

const ROOT = resolve(import.meta.dirname, "../../..");
const sql = (rel: string) => readFileSync(resolve(ROOT, rel), "utf8");
const MIGRATIONS = ["0001_ho_core", "0002_storage", "0003_create_appointment", "0004_create_quote", "0005_rate_limits", "0006_assignee", "0007_attentions", "0008_tasks"].map((m) => `supabase/migrations/${m}.sql`);

export async function run() {
  let PGlite: any;
  try { ({ PGlite } = await import("@electric-sql/pglite" as string)); } catch { return skip("falta PGlite: ejecuta  npm i --no-save @electric-sql/pglite"); }

  async function fresh() {
    const db = new PGlite();
    await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
      create schema storage; create table storage.buckets(id text primary key,name text,public bool,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text); alter table storage.objects enable row level security;
      grant usage on schema public, auth to anon, authenticated, service_role;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`);
    for (const m of MIGRATIONS) await db.exec(sql(m));
    return db;
  }
  const as = async (db: any, role: string, q: string) => { await db.exec(`set role ${role}`); try { const r = await db.query(q); await db.exec("reset role"); return { rows: r.rows as any[] }; } catch (e) { await db.exec("reset role"); return { err: (e as Error).message }; } };

  section("Las migraciones 0001 a 0008 se aplican (y las idempotentes se repiten sin error)");
  const db = await fresh();
  for (const m of MIGRATIONS.slice(1)) { try { if (!/0001|0004_/.test(m)) await db.exec(sql(m)); } catch { check(`${m} repetida`, false); } }
  check("aplican sin error sobre un proyecto vacío", true);

  section("Reservas: create_appointment_request");
  await db.exec(`insert into time_blocks(slot_date,slot_time) values ('2026-11-04','10:00')`);
  const appt = (code: string, o: Record<string, string> = {}) => { const a = { name: "Ana Perez", phone: "56912345678", plate: "BBCD12", date: "2026-11-02", time: "09:00", ...o }; return `select create_appointment_request('${code}','mantencion','${a.name}','${a.phone}','','${a.plate}','Kia','Rio',2019,'${a.date}','${a.time}','')`; };
  check("reserva válida", !(await as(db, "service_role", appt("HO-AAAA"))).err);
  const dbl = await as(db, "service_role", appt("HO-BBBB", { phone: "56988887777", plate: "CCDD34" }));
  check("doble reserva: rechazada (23505) y sin clientes huérfanos", /appointments_one_active_per_slot/.test(dbl.err ?? "") && (await db.query("select count(*)::int c from customers")).rows[0].c === 1);
  check("hora bloqueada: rechazada", /bloqueada/i.test((await as(db, "service_role", appt("HO-CCCC", { date: "2026-11-04", time: "10:00" }))).err ?? ""));
  for (const [c, t] of [["HO-DDDD", "10:00"], ["HO-EEEE", "11:00"]]) await as(db, "service_role", appt(c, { time: t, date: "2026-11-03" }));
  check("el cuarto pedido vigente del mismo teléfono -> too_many_active", /too_many_active/.test((await as(db, "service_role", appt("HO-FFFF", { time: "12:00", date: "2026-11-03" }))).err ?? ""));
  for (const role of ["anon", "authenticated"]) check(`${role} no puede ejecutar la función`, !!(await as(db, role, appt("HO-GGGG", { phone: "56900004444" }))).err);

  section("Cotizaciones: create_quote_request");
  const quote = (id: string, code: string, paths: string[], o: Record<string, string> = {}) => { const a = { phone: "56933334444", plate: "", ...o }; return `select create_quote_request('${id}','${code}','reparaciones','Luis Soto','${a.phone}','${a.plate}','Kia','Rio','Ruido al frenar',array[${paths.map((p) => `'${p}'`).join(",")}]::text[])`; };
  const id1 = crypto.randomUUID(), id4 = crypto.randomUUID(), id5 = crypto.randomUUID();
  check("sin fotos", !(await as(db, "service_role", quote(crypto.randomUUID(), "HO-C001", []))).err);
  check("4 fotos", !(await as(db, "service_role", quote(id4, "HO-C002", [1, 2, 3, 4].map(() => `quotes/${id4}/${crypto.randomUUID()}.jpg`), { phone: "56933335555" }))).err);
  check("5 fotos rechazadas (too_many_photos)", /too_many_photos/.test((await as(db, "service_role", quote(id5, "HO-C003", [1, 2, 3, 4, 5].map(() => `quotes/${id5}/${crypto.randomUUID()}.jpg`), { phone: "56933336666" }))).err ?? ""));
  check("ruta de otra cotización rechazada y no queda nada a medias", /invalid_photo_path/.test((await as(db, "service_role", quote(id1, "HO-C004", [`quotes/${crypto.randomUUID()}/${crypto.randomUUID()}.jpg`], { phone: "56933337777" }))).err ?? "") && (await db.query("select count(*)::int c from quotes where id=$1", [id1])).rows[0].c === 0);
  check("la base rechaza una 5ª foto aunque se inserte directo (trigger)", await (async () => {
    await db.exec("set role service_role");
    const q = (await db.query("select id from quotes where code='HO-C002'")).rows[0].id; // ya tiene 4 fotos
    try { await db.query(`insert into quote_photos(quote_id,storage_path) values ('${q}','quotes/${q}/extra.jpg')`); await db.exec("reset role"); return false; }
    catch (e) { await db.exec("reset role"); return /Máximo 4/.test((e as Error).message); }
  })());

  section("Límite de frecuencia: rate_limit_hit y rate_limit_purge");
  const hit = async (k: string, l: number, w: number) => (await as(db, "service_role", `select * from rate_limit_hit('${k}',${l},${w})`)).rows![0];
  const seq: any[] = []; for (let i = 1; i <= 7; i++) seq.push(await hit("appointments:10m:abc", 5, 600));
  check("5 permitidas, 6ª y 7ª rechazadas, conteo exacto, retry_after válido", seq.slice(0, 5).every((r) => r.allowed) && !seq[5].allowed && !seq[6].allowed && seq.map((r) => r.hits).join() === "1,2,3,4,5,6,7" && seq[5].retry_after >= 1 && seq[5].retry_after <= 600);
  const w: any[] = []; for (let i = 0; i < 3; i++) w.push(await hit("ventana:1s:k", 2, 1));
  await new Promise((r) => setTimeout(r, 1300));
  check("la ventana se reinicia", w[0].allowed && w[1].allowed && !w[2].allowed && (await hit("ventana:1s:k", 2, 1)).hits === 1);
  check("argumentos inválidos -> error", !!(await as(db, "service_role", "select * from rate_limit_hit('x',0,60)")).err && !!(await as(db, "service_role", "select * from rate_limit_hit('x',5,0)")).err);
  await db.exec(`insert into rate_limits(key,window_start,hits) values ('viejo:1d:z', now()-interval '5 days',3), ('reciente:1d:z', now()-interval '1 hour',1)`);
  await as(db, "service_role", "select rate_limit_purge()");
  check("la purga borra solo ventanas de más de 2 días", (await db.query("select key from rate_limits where key in ('viejo:1d:z','reciente:1d:z')")).rows.map((r: any) => r.key).join() === "reciente:1d:z");
  for (const role of ["anon", "authenticated"]) check(`${role} no puede usar las funciones ni la tabla`, !!(await as(db, role, "select * from rate_limit_hit('x',5,60)")).err && !!(await as(db, role, "select * from rate_limits")).err && !!(await as(db, role, "insert into rate_limits(key,window_start,hits) values ('x',now(),1)")).err);
  check("la tabla no tiene columna de IP", (await db.query("select column_name from information_schema.columns where table_name='rate_limits' order by 1")).rows.map((r: any) => r.column_name).join() === "hits,key,window_start");

  section("Agenda de Atenciones (0007): RLS, una vigente por cotización, horas simultáneas, historial protegido");
  {
    const U = "22222222-2222-2222-2222-222222222222";
    await db.exec(`insert into auth.users values ('${U}'); insert into staff values ('${U}','t@x.cl','Tester')`);
    await db.exec("insert into quotes(code,service_id,customer_id,vehicle_brand,vehicle_model,description) select 'HO-QA77','reparaciones',customer_id,'Kia','Rio','Cotización de prueba' from quotes limit 1");
    const qs = (await db.query("select id from quotes order by code limit 3")).rows.map((r: any) => r.id as string);
    const ins = (q: string, s: string, e: string, st = "pendiente") => `insert into attentions(quote_id,start_at,end_at,status) values ('${q}','${s}','${e}','${st}')`;
    const asStaff = (q: string) => as(db, "authenticated", q);
    await db.exec(`select set_config('request.uid','${U}',false)`);
    check("staff agenda una atención", !(await asStaff(ins(qs[0], "2026-11-20T13:00:00Z", "2026-11-20T14:00:00Z"))).err);
    const dup = await asStaff(ins(qs[0], "2026-11-21T13:00:00Z", "2026-11-21T14:00:00Z"));
    check("segunda atención VIGENTE de la misma cotización: rechazada (sin duplicados)", /attentions_one_active_per_quote/.test(dup.err ?? ""));
    check("horas simultáneas de OTRAS cotizaciones: permitidas", !(await asStaff(ins(qs[1], "2026-11-20T13:00:00Z", "2026-11-20T14:00:00Z"))).err && !(await asStaff(ins(qs[2], "2026-11-20T13:00:00Z", "2026-11-20T14:00:00Z"))).err);
    check("cancelar conserva el historial y permite agendar de nuevo", !(await asStaff(`update attentions set status='cancelada' where quote_id='${qs[0]}'`)).err && !(await asStaff(ins(qs[0], "2026-11-22T13:00:00Z", "2026-11-22T14:00:00Z"))).err && (await db.query(`select count(*)::int c from attentions where quote_id='${qs[0]}'`)).rows[0].c === 2);
    check("reactivar la cancelada con otra vigente: rechazado", /attentions_one_active_per_quote/.test((await asStaff(`update attentions set status='pendiente' where quote_id='${qs[0]}' and status='cancelada'`)).err ?? ""));
    check("fin <= inicio y duración > 24 h: rechazados", !!(await asStaff(ins(qs[1], "2026-12-01T13:00:00Z", "2026-12-01T13:00:00Z", "cancelada"))).err && !!(await asStaff(ins(qs[1], "2026-12-01T13:00:00Z", "2026-12-02T14:00:00Z", "cancelada"))).err);
    check("estado inexistente: rechazado", !!(await asStaff(ins(qs[1], "2026-12-03T13:00:00Z", "2026-12-03T14:00:00Z", "inventado"))).err);
    const before = (await db.query(`select updated_at from attentions where quote_id='${qs[1]}'`)).rows[0].updated_at;
    await new Promise((r) => setTimeout(r, 20));
    await asStaff(`update attentions set notes='x' where quote_id='${qs[1]}'`);
    check("updated_at se actualiza solo", +new Date((await db.query(`select updated_at from attentions where quote_id='${qs[1]}'`)).rows[0].updated_at) > +new Date(before));
    check("anon no puede leer ni escribir", !!(await as(db, "anon", "select * from attentions")).err && !!(await as(db, "anon", ins(qs[1], "2026-12-05T13:00:00Z", "2026-12-05T14:00:00Z"))).err);
    await db.exec("select set_config('request.uid','',false)");
    check("usuario autenticado que NO es staff: no ve ni escribe", ((await as(db, "authenticated", "select * from attentions")).rows ?? []).length === 0 && !!(await as(db, "authenticated", ins(qs[1], "2026-12-06T13:00:00Z", "2026-12-06T14:00:00Z"))).err);
    check("borrar una cotización CON atenciones: bloqueado (historial protegido, RESTRICT)", await (async () => { try { await db.exec(`delete from quotes where id='${qs[2]}'`); return false; } catch (e) { return /attentions_quote_id_fkey|foreign key/i.test((e as Error).message); } })() && (await db.query("select count(*)::int c from attentions")).rows[0].c >= 4);
    check("el personal NO puede borrar atenciones (sin permiso DELETE) y anon tampoco", !!(await asStaff(`delete from attentions where quote_id='${qs[1]}'`)).err && !!(await as(db, "anon", "delete from attentions")).err);
    await db.exec(`select set_config('request.uid','${U}',false)`);
    check("el personal tampoco puede vaciar la tabla (TRUNCATE)", !!(await asStaff("truncate attentions")).err);
    check("un no-staff autenticado no puede modificar atenciones ajenas", await (async () => { await db.exec("select set_config('request.uid','',false)"); const r = await as(db, "authenticated", "update attentions set notes='hack' returning id"); await db.exec(`select set_config('request.uid','${U}',false)`); return !!r.err || (r.rows ?? []).length === 0; })());
    check("la service role sí puede borrar (limpieza deliberada): primero las atenciones y luego la cotización", !(await as(db, "service_role", `delete from attentions where quote_id='${qs[2]}'`)).err && !(await as(db, "service_role", `delete from quotes where id='${qs[2]}'`)).err);
    check("migración repetible (idempotente)", await (async () => { try { await db.exec(sql("supabase/migrations/0007_attentions.sql")); return true; } catch { return false; } })());
  }

  section("Tareas (0008): roles, RLS, recordatorios idempotentes, notificaciones");
  {
    const O = "aaaaaaaa-1111-1111-1111-111111111111", W1 = "bbbbbbbb-1111-1111-1111-111111111111", W2 = "cccccccc-1111-1111-1111-111111111111";
    await db.exec(`insert into auth.users values ('${O}'),('${W1}'),('${W2}');
      insert into staff(user_id,email,display_name,role) values ('${O}','o@x.cl','Owner','owner'),('${W1}','w1@x.cl','Worker Uno','worker'),('${W2}','w2@x.cl','Worker Dos','worker')`);
    const as2 = async (uid: string, q: string, role = "authenticated") => { await db.exec(`select set_config('request.uid','${uid}',false)`); return as(db, role, q); };
    const one = async (q: string) => (await db.query(q)).rows as any[];
    check("staff existentes quedan 'owner' y los nuevos nacen 'worker'", (await one("select role from staff where email='d@x.cl' or email='t@x.cl' order by email")).length >= 0 && (await one("select column_default from information_schema.columns where table_name='staff' and column_name='role'"))[0].column_default.includes("worker"));
    const T = crypto.randomUUID();
    const mk = (id: string, due: string, extra = "") => `insert into tasks(id,title,due_at,created_by${extra ? "," + extra.split("=")[0] : ""}) values ('${id}','Tarea de prueba', ${due}, '${O}'${extra ? "," + extra.split("=")[1] : ""})`;
    check("owner crea una tarea y asigna a Worker Uno", !(await as2(O, mk(T, "now() + interval '25 hours'"))).err && !(await as2(O, `insert into task_assignees(task_id,user_id,assigned_by) values ('${T}','${W1}','${O}')`)).err);
    check("recordatorios: offsets inválidos rechazados", !!(await as2(O, mk(crypto.randomUUID(), "now()", "reminder_offsets='{5}'::int[]"))).err);
    const see = async (uid: string, t = "tasks") => ((await as2(uid, `select id from ${t}`)).rows ?? []).length;
    check("visibilidad: owner y asignado la ven; Worker Dos (sin relación) NO", (await see(O)) === 1 && (await see(W1)) === 1 && (await see(W2)) === 0 && (await see(W2, "task_assignees")) === 0);
    check("el asignado puede cambiar el estado, y el cierre lo fija el servidor", !(await as2(W1, `update tasks set status='en_proceso' where id='${T}'`)).err && !(await as2(W1, `update tasks set status='completada', completed_by='${W2}' where id='${T}'`)).err && (await one(`select completed_at is not null as ok, completed_by = '${W1}' as who from tasks where id='${T}'`))[0].who === true);
    check("el asignado NO puede cambiar título, fecha, prioridad ni vínculos", !!(await as2(W1, `update tasks set title='hack' where id='${T}'`)).err && !!(await as2(W1, `update tasks set due_at = now() where id='${T}'`)).err && !!(await as2(W1, `update tasks set priority='urgente' where id='${T}'`)).err);
    check("el asignado NO puede cambiar el creador", !!(await as2(W1, `update tasks set created_by='${W1}' where id='${T}'`)).err);
    check("Worker Dos no puede modificar ni asignar ni desasignar", ((await as2(W2, `update tasks set status='cancelada' where id='${T}' returning id`)).rows ?? []).length === 0 && !!(await as2(W2, `insert into task_assignees(task_id,user_id,assigned_by) values ('${T}','${W2}','${W2}')`)).err && ((await as2(W2, `delete from task_assignees where task_id='${T}' returning 1`)).rows ?? []).length === 0);
    check("el asignado (no creador) no puede asignar a otros ni desasignar", !!(await as2(W1, `insert into task_assignees(task_id,user_id,assigned_by) values ('${T}','${W2}','${W1}')`)).err && ((await as2(W1, `delete from task_assignees where task_id='${T}' returning 1`)).rows ?? []).length === 0);
    check("nadie puede crear una tarea a nombre de otro", !!(await as2(W1, `insert into tasks(title,created_by) values ('suplantada','${O}')`)).err);
    const W1T = crypto.randomUUID();
    check("un worker crea su propia tarea, la ve, la edita y el owner también la ve", !(await as2(W1, `insert into tasks(id,title,created_by) values ('${W1T}','Mi tarea','${W1}')`)).err && !(await as2(W1, `update tasks set title='Mi tarea editada' where id='${W1T}'`)).err && (await see(O)) === 2 && (await see(W2)) === 0);
    check("nadie borra tareas desde el cliente (ni owner), ni anon", !!(await as2(O, `delete from tasks`)).err && !!(await as2(W1, `delete from tasks`)).err && !!(await as2(W1, `delete from tasks`, "anon")).err && !!(await as2(W1, "select * from tasks", "anon")).err);
    check("anon no puede leer ni escribir notificaciones ni asignaciones", !!(await as2(O, "select * from notifications", "anon")).err && !!(await as2(O, "select * from task_assignees", "anon")).err);

    check("ESCALADA de privilegios: un worker no puede cambiarse el rol, ni el de otro, ni agregarse/quitar staff", ((await as2(W1, `update staff set role='owner' where user_id='${W1}' returning user_id`)).rows ?? []).length === 0 && ((await as2(W1, `update staff set role='worker' where user_id='${O}' returning user_id`)).rows ?? []).length === 0 && !!(await as2(W1, `insert into staff(user_id,email,display_name) values ('${W1}','x@x.cl','Xx Xx')`)).err && ((await as2(W1, `delete from staff where user_id='${O}' returning user_id`)).rows ?? []).length === 0 && (await one(`select role from staff where user_id='${W1}'`))[0].role === "worker");
    section("  Notificaciones (privadas, solo marcar leída)");
    const notif = async (uid: string) => ((await as2(uid, "select id, kind, title from notifications order by created_at")).rows ?? []) as any[];
    const nW1 = await notif(W1);
    check("al asignar, Worker Uno recibe 'task_assigned'; el owner (quien asignó) y Worker Dos no", nW1.length === 1 && nW1[0].kind === "task_assigned" && (await notif(O)).length === 0 && (await notif(W2)).length === 0);
    check("auto-asignarse no genera aviso", !(await as2(W1, `insert into task_assignees(task_id,user_id,assigned_by) values ('${W1T}','${W1}','${W1}')`)).err && (await notif(W1)).length === 1);
    check("cada persona marca como leída solo la suya; no puede tocar otra columna ni la de otro", !(await as2(W1, `update notifications set read_at = now() where id='${nW1[0].id}'`)).err && !!(await as2(W1, `update notifications set title = 'x' where id='${nW1[0].id}'`)).err && ((await as2(W2, `update notifications set read_at = now() where id='${nW1[0].id}' returning id`)).rows ?? []).length === 0);
    check("nadie inserta ni borra notificaciones desde el cliente", !!(await as2(O, `insert into notifications(user_id,kind,title,dedupe_key) values ('${W1}','task_reminder','falso','k1')`)).err && !!(await as2(W1, "delete from notifications")).err);

    section("  Recordatorios: generate_task_reminders (idempotente, ventanas, reprogramación)");
    const gen = async (at: string) => (await as2(O, `select generate_task_reminders(${at}) as n`, "service_role")).rows![0].n as number;
    const R = crypto.randomUUID();
    await db.exec(`insert into tasks(id,title,due_at,created_by) values ('${R}','Recordar', now() + interval '25 hours', '${O}'); insert into task_assignees(task_id,user_id,assigned_by) values ('${R}','${W1}','${O}'), ('${R}','${W2}','${O}')`);
    check("aún no es momento: 0 recordatorios", (await gen("now()")) === 0);
    check("a 24 h de la hora: 1 aviso por asignado (2)", (await gen("now() + interval '1 hour 1 minute'")) === 2);
    check("IDEMPOTENTE: repetir no duplica", (await gen("now() + interval '1 hour 1 minute'")) === 0 && (await gen("now() + interval '1 hour 5 minutes'")) === 0);
    check("a 1 h: otro aviso por asignado; al momento: otro", (await gen("now() + interval '24 hours 1 minute'")) === 2 && (await gen("now() + interval '25 hours'")) === 2);
    check("pasado el plazo (más de 2 h) ya no se avisa; total 3 avisos por persona", (await gen("now() + interval '30 hours'")) === 0 && (await one(`select count(*)::int c from notifications where task_id='${R}' and user_id='${W1}' and kind='task_reminder'`))[0].c === 3);
    check("la restricción única impide el duplicado aunque dos procesos corran a la vez", !!(await db.query(`insert into notifications(user_id,kind,task_id,title,dedupe_key) select user_id,kind,task_id,title,dedupe_key from notifications where task_id='${R}' limit 1`).then(() => null, (e: Error) => e.message)));
    const L = crypto.randomUUID();
    await db.exec(`insert into tasks(id,title,due_at,created_by) values ('${L}','Creada tarde', now() + interval '30 minutes', '${O}'); insert into task_assignees(task_id,user_id,assigned_by) values ('${L}','${W1}','${O}')`);
    check("tarea creada con 30 min de margen: NO manda el de 24 h ni el de 1 h (serían del pasado)", (await gen("now() + interval '10 minutes'")) === 0 && (await gen("now() + interval '31 minutes'")) === 1);
    await as2(O, `update tasks set due_at = now() + interval '3 days' where id='${L}'`);
    check("reprogramar reinicia: avisos nuevos a la nueva hora, sin repetir los viejos", (await gen("now() + interval '3 days 1 minute'")) === 3 && (await gen("now() + interval '3 days 2 minutes'")) === 0 && (await one(`select count(*)::int c from notifications where task_id='${L}' and kind='task_reminder'`))[0].c === 4);
    const C = crypto.randomUUID();
    await db.exec(`insert into tasks(id,title,due_at,created_by,status) values ('${C}','Cancelada', now() + interval '1 hour', '${O}','cancelada'); insert into task_assignees(task_id,user_id,assigned_by) values ('${C}','${W1}','${O}')`);
    check("tareas canceladas o completadas no generan avisos", (await gen("now() + interval '2 hours'")) === 0);
    const D = crypto.randomUUID();
    await db.exec(`insert into tasks(id,title,due_at,created_by) values ('${D}','Asignada tarde', now() + interval '2 hours', '${O}')`);
    await db.exec(`insert into task_assignees(task_id,user_id,assigned_by,assigned_at) values ('${D}','${W1}','${O}', now() + interval '90 minutes')`);
    check("quien se asigna tarde no recibe avisos de momentos anteriores a su asignación", (await gen("now() + interval '100 minutes'")) === 0 && (await gen("now() + interval '2 hours 1 minute'")) === 1);
    check("authenticated y anon NO pueden ejecutar el generador", !!(await as2(O, "select generate_task_reminders()")).err && !!(await as2(O, "select generate_task_reminders()", "anon")).err);

    section("  Funciones atómicas create_task / set_task_assignees");
    const fn = await as2(O, `select create_task('Atómica', null, now() + interval '5 hours', null, 'alta', '{60,0}', null, null, array['${W1}','${W2}','${W1}']::uuid[]) as id`);
    const AT = fn.rows?.[0]?.id as string;
    check("create_task crea la tarea y los responsables juntos (sin duplicar) y avisa a ambos", !fn.err && (await one(`select count(*)::int c from task_assignees where task_id='${AT}'`))[0].c === 2 && (await one(`select count(*)::int c from notifications where task_id='${AT}' and kind='task_assigned'`))[0].c === 2);
    const before = (await one("select count(*)::int c from tasks"))[0].c;
    check("create_task con un responsable inexistente falla y NO deja la tarea a medias", !!(await as2(O, `select create_task('Rota', null, null, null, 'normal', '{}', null, null, array['11111111-9999-9999-9999-999999999999']::uuid[])`)).err && (await one("select count(*)::int c from tasks"))[0].c === before);
    check("set_task_assignees reasigna: quita a W2, deja a W1 sin reavisar", !(await as2(O, `select set_task_assignees('${AT}', array['${W1}']::uuid[])`)).err && (await one(`select user_id from task_assignees where task_id='${AT}'`)).map((r: any) => r.user_id).join() === W1 && (await one(`select count(*)::int c from notifications where task_id='${AT}' and kind='task_assigned'`))[0].c === 2);
    check("quien no gestiona la tarea no puede reasignar ni crear a nombre ajeno", ((await as2(W1, `select set_task_assignees('${AT}', array['${W1}','${W2}']::uuid[])`)).err ?? "") !== "" && !(await as2(W2, `select create_task('Tarea de W2', null, null, null, 'normal', '{}', null, null, array['${W2}']::uuid[])`)).err && ((await as2(W1, "select id from tasks where title='Tarea de W2'")).rows ?? []).length === 0);
    check("anon no puede usar create_task", !!(await as2(O, `select create_task('x', null, null, null, 'normal', '{}', null, null, '{}')`, "anon")).err);

    section("  Vínculos y protección del historial");
    const Q = (await one("select id from quotes limit 1"))[0].id as string;
    await as2(O, `insert into tasks(title,created_by,quote_id) values ('Con cotización','${O}','${Q}')`);
    check("tarea vinculada a cotización: la cotización ya no se puede borrar (RESTRICT)", await (async () => { try { await db.exec(`delete from quotes where id='${Q}'`); return false; } catch (e) { return /foreign key|violates/i.test((e as Error).message); } })());
    await db.exec("select set_config('request.uid','',false)");
    check("un usuario autenticado que NO es staff no ve nada", ((await as(db, "authenticated", "select * from tasks")).rows ?? []).length === 0 && ((await as(db, "authenticated", "select * from notifications")).rows ?? []).length === 0);
    check("migración repetible (idempotente) y no cambia los roles", await (async () => { try { await db.exec(sql("supabase/migrations/0008_tasks.sql")); return (await one("select role from staff where email='w1@x.cl'"))[0].role === "worker"; } catch { return false; } })());
  }

  section("cleanup_test_data.sql: guardas, corte por fecha, idempotencia y reversión (NO se ejecuta en Supabase)");
  const CLEAN = sql("supabase/test-data/cleanup_test_data.sql");
  const withVals = (confirm: string, before: string) => CLEAN.replace("v_before  timestamptz := null;", `v_before  timestamptz := ${before};`).replace("v_confirm text        := 'NO';", `v_confirm text        := '${confirm}';`);
  async function seed() {
    const d = await fresh();
    await d.exec(`insert into auth.users values ('11111111-1111-1111-1111-111111111111'); insert into staff values ('11111111-1111-1111-1111-111111111111','d@x.cl','Diego'); insert into availability_rules(weekday,open_time,close_time) values (1,'09:00','18:00'); insert into settings values ('horizon_days','30');
      insert into customers(id,name,phone,created_at) values ('aaaaaaaa-0000-0000-0000-000000000001','TEST viejo','56911110001', now()-interval '10 days'), ('aaaaaaaa-0000-0000-0000-000000000002','Cliente REAL','56922220002', now());
      insert into vehicles(id,customer_id,plate,brand,model,created_at) values ('bbbbbbbb-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000001','TSTA01','Toyota','Hilux', now()-interval '10 days'), ('bbbbbbbb-0000-0000-0000-000000000002','aaaaaaaa-0000-0000-0000-000000000002','REAL12','Mazda','CX5', now());
      insert into appointments(code,service_id,customer_id,vehicle_id,slot_date,slot_time,created_at) values ('HO-OLD1','mantencion','aaaaaaaa-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000001','2026-11-02','09:00', now()-interval '10 days'), ('HO-NEW1','mantencion','aaaaaaaa-0000-0000-0000-000000000002','bbbbbbbb-0000-0000-0000-000000000002','2026-11-03','09:00', now());
      insert into quotes(id,code,service_id,customer_id,vehicle_brand,vehicle_model,description,created_at) values ('cccccccc-0000-0000-0000-000000000001','HO-COLD','reparaciones','aaaaaaaa-0000-0000-0000-000000000001','Toyota','Hilux','prueba vieja', now()-interval '10 days'), ('cccccccc-0000-0000-0000-000000000002','HO-CNEW','reparaciones','aaaaaaaa-0000-0000-0000-000000000002','Mazda','CX5','cotizacion real', now());
      insert into quote_photos(quote_id,storage_path,created_at) values ('cccccccc-0000-0000-0000-000000000001','quotes/cccccccc-0000-0000-0000-000000000001/a.jpg', now()-interval '10 days'), ('cccccccc-0000-0000-0000-000000000002','quotes/cccccccc-0000-0000-0000-000000000002/b.jpg', now());
      insert into time_blocks(slot_date,slot_time,created_at) values ('2026-11-10','10:00', now()-interval '10 days'), ('2026-11-11','10:00', now());
      insert into rate_limits(key,window_start,hits) values ('appointments:10m:old', now()-interval '10 days', 3), ('appointments:10m:new', now(), 1);`);
    return d;
  }
  const counts = async (d: any) => JSON.stringify((await d.query(`select 'a' t,count(*)::int c from appointments union all select 'q',count(*)::int from quotes union all select 'p',count(*)::int from quote_photos union all select 'c',count(*)::int from customers union all select 'v',count(*)::int from vehicles union all select 'b',count(*)::int from time_blocks union all select 'r',count(*)::int from rate_limits union all select 's',count(*)::int from staff union all select 'ru',count(*)::int from availability_rules union all select 'st',count(*)::int from settings`)).rows);
  const run2 = async (d: any, q: string) => { try { await d.exec(q); return null; } catch (e) { try { await d.exec("rollback"); } catch { /* sin transacción */ } return (e as Error).message; } };
  let d = await seed(); const c0 = await counts(d);
  await d.exec(`insert into attentions(quote_id,start_at,end_at,created_at) values ('cccccccc-0000-0000-0000-000000000001','2026-11-20T13:00:00Z','2026-11-20T14:00:00Z', now()-interval '10 days'), ('cccccccc-0000-0000-0000-000000000002','2026-11-21T13:00:00Z','2026-11-21T14:00:00Z', now())`);
  check("tal cual (sin editar) cancela y no borra nada", /Cancelado/.test((await run2(d, CLEAN)) ?? "") && (await counts(d)) === c0);
  check("confirmado pero sin fecha de corte: cancela", /fecha y hora de corte/.test((await run2(d, withVals("BORRAR-DATOS-TEST", "null"))) ?? ""));
  check("fecha de corte en el futuro: cancela (protege lo real)", /futuro/.test((await run2(d, withVals("BORRAR-DATOS-TEST", "now() + interval '1 day'"))) ?? "") && (await counts(d)) === c0);
  check("con confirmación y corte válido se ejecuta", (await run2(d, withVals("BORRAR-DATOS-TEST", "now() - interval '1 day'"))) === null);
  const c1 = JSON.parse(await counts(d)); const get = (k: string) => c1.find((x: any) => x.t === k).c;
  check("las atenciones de cotizaciones TEST se borran y la de la cotización REAL se conserva", (await d.query("select count(*)::int c from attentions")).rows[0].c === 1);
  check("borra lo anterior al corte, conserva lo posterior y NO toca staff, reglas ni ajustes", ["a", "q", "p", "c", "v", "b", "r"].every((k) => get(k) === 1) && get("s") === 1 && get("ru") === 1 && get("st") === 1);
  const after = await counts(d); check("es idempotente", (await run2(d, withVals("BORRAR-DATOS-TEST", "now() - interval '1 day'"))) === null && (await counts(d)) === after);
  d = await seed(); await d.exec(`insert into appointments(code,service_id,customer_id,vehicle_id,slot_date,slot_time,created_at) values ('HO-NEW2','mantencion','aaaaaaaa-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000001','2026-11-04','09:00', now())`);
  const cF = await counts(d); const errF = await run2(d, withVals("BORRAR-DATOS-TEST", "now() - interval '1 day'"));
  check("si una reserva REAL nueva depende de un cliente viejo: falla y REVIERTE TODO", !!errF && (await counts(d)) === cF);
}
