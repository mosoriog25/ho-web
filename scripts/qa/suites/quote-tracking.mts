// Seguimiento de cotizaciones (0009) SIN tocar Supabase: Postgres LOCAL (PGlite) con ambos usuarios (Diego y Cristóbal), permisos,
// acciones simultáneas, datos antiguos intactos y la lógica de las pestañas de la pantalla.
//   npm i --no-save @electric-sql/pglite
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { check, section, skip } from "../lib.mts";
import { inTab, trackingList, respondedLabel, confirmedLabel, shortName } from "../../../src/lib/quote-tracking.ts";
import { demoAdminApi } from "../../../src/lib/data/demo-admin.ts";
import type { Quote } from "../../../src/lib/data/types.ts";

const ROOT = resolve(import.meta.dirname, "../../..");
const sql = (rel: string) => readFileSync(resolve(ROOT, rel), "utf8");
const MIGRATIONS = ["0001_ho_core", "0002_storage", "0003_create_appointment", "0004_create_quote", "0005_rate_limits", "0006_assignee", "0007_staff_pin", "0008_manual_quotes_push", "0009_quote_tracking"].map((m) => `supabase/migrations/${m}.sql`);
const DIEGO = "11111111-1111-1111-1111-111111111111";
const CRIS = "22222222-2222-2222-2222-222222222222";
const OUT = "33333333-3333-3333-3333-333333333333";

const mk = (over: Partial<Quote>): Quote => ({ id: crypto.randomUUID(), code: "HO-X", status: "nueva", serviceId: "reparaciones", customer: { name: "C", phone: "1" }, description: "", photos: [], createdAt: new Date().toISOString(), source: "web", ...over });

export async function run() {
  section("Pestañas y etiquetas (lógica de la pantalla)");
  const qs = [
    mk({ status: "respondida", respondedBy: "Diego Hofer", assignedTo: "otro" }),
    mk({ status: "confirmada", respondedBy: "Cristóbal Hofer", confirmedBy: "Diego Hofer" }),
    mk({ status: "nueva", assignedTo: "diego-id" }), // asignada a Diego pero SIN responder
    mk({ status: "en_revision" }),
    mk({ status: "respondida" }), // antigua: sin quién respondió
  ];
  check("Diego = las que ÉL respondió (no las asignadas a él)", trackingList(qs, "diego", "todos").length === 1 && trackingList(qs, "diego", "todos")[0].respondedBy === "Diego Hofer");
  check("Cristóbal acepta tilde y nombre completo", trackingList(qs, "cristobal", "todos").length === 1);
  check("Sin responder = nueva o en revisión (la respondida antigua NO cuenta)", trackingList(qs, "sin_responder", "todos").length === 2);
  check("Todas incluye todo, y el filtro de estado se combina con la pestaña", trackingList(qs, "todas", "todos").length === 5 && trackingList(qs, "todas", "respondida").length === 2 && trackingList(qs, "diego", "confirmada").length === 0 && inTab(qs[1], "cristobal"));
  check("etiquetas breves en pantalla, nombre completo en los datos", shortName("Diego Hofer") === "Diego" && respondedLabel(qs[0]) === "Respondida por Diego" && confirmedLabel(qs[1]) === "Confirmada por Diego" && respondedLabel(qs[4]) === "Respondida" && respondedLabel(qs[2]) === "");

  section("Modo demo: respondió y confirmó distintas personas");
  const store: { quotes: Quote[] } = { quotes: [mk({ id: "q1" })] };
  (globalThis as any).window = { localStorage: { getItem: () => JSON.stringify({ appointments: [], blocks: [], quotes: store.quotes }), setItem: (_: string, v: string) => { store.quotes = JSON.parse(v).quotes; } }, dispatchEvent: () => true };
  const d1 = await demoAdminApi.quoteStep("q1", "respond", { actor: "Diego" });
  const d2 = await demoAdminApi.quoteStep("q1", "confirm", { actor: "Cristóbal" });
  check("responde Diego y confirma Cristóbal: cada dato con su persona y fecha", d1.respondedBy === "Diego" && d2.respondedBy === "Diego" && d2.confirmedBy === "Cristóbal" && !!d2.confirmedAt && d2.status === "confirmada");
  check("responder otra vez no cambia quién respondió", (await demoAdminApi.quoteStep("q1", "respond", { actor: "Cristóbal" })).outcome === "already" && store.quotes[0].respondedBy === "Diego");

  delete (globalThis as any).window; // el stub solo vale para el modo demo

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
  for (const m of MIGRATIONS.slice(0, 8)) await db.exec(sql(m));
  await db.exec(`insert into auth.users values ('${DIEGO}'),('${CRIS}'),('${OUT}');
    insert into staff values ('${DIEGO}','diego@x.cl','Diego Hofer'),('${CRIS}','cris@x.cl','Cristóbal Hofer');`);
  const as = async (role: string, q: string, params: unknown[] = [], uid = "") => {
    await db.exec(`set request.uid = '${uid}'; set role ${role}`);
    try { const r = await db.query(q, params); await db.exec("reset role"); return { rows: r.rows as any[] }; } catch (e) { await db.exec("reset role"); return { err: (e as Error).message, rows: [] as any[] }; }
  };
  const mkQuote = async (code: string, status = "nueva") => { const id = crypto.randomUUID(); await as("service_role", "select create_quote_request($1,$2,'reparaciones','Cliente','56911112222',null,'Mazda','3','Ruido',array[]::text[])", [id, code]); if (status !== "nueva") await db.exec(`update quotes set status='${status}' where id='${id}'`); return id; };
  const legacy = await mkQuote("HO-OLD1", "respondida"); // existía ANTES de 0009 como "respondida"
  const legacy2 = await mkQuote("HO-OLD2", "en_revision");
  const before = (await db.query("select id, code, status, description, created_at from quotes order by code")).rows;

  section("Migración 0009 sobre datos existentes");
  check("se aplica sin error", await db.exec(sql(MIGRATIONS[8])).then(() => true, (e: Error) => (console.log(e.message), false)));
  check("se repite sin error (idempotente)", await db.exec(sql(MIGRATIONS[8])).then(() => true, () => false));
  const after = (await db.query("select id, code, status, description, created_at, responded_by, responded_at, confirmed_by, confirmed_at, responded_by_name from quotes order by code")).rows;
  check("conserva TODOS los registros tal cual", after.length === before.length && before.every((b: any, i: number) => ["id", "code", "status", "description", "created_at"].every((k) => String(b[k]) === String(after[i][k]))));
  check("las antiguas quedan SIN quién respondió ni fecha (no se inventa)", after.every((r: any) => r.responded_by === null && r.responded_at === null && r.confirmed_by === null && r.responded_by_name === null));
  const step = (id: string, action: string, uid: string, to = "en_revision", role = "authenticated") => as(role, "select admin_quote_step($1,$2,$3) r", [id, action, to], uid);

  section("Flujo con Diego y con Cristóbal (la persona sale de la sesión)");
  const q = await mkQuote("HO-NEW1");
  const rv = await step(q, "review", DIEGO);
  check("nueva -> en revisión", !rv.err && rv.rows[0].r.status === "en_revision" && rv.rows[0].r.outcome === "ok");
  const r1 = (await step(q, "respond", DIEGO)).rows[0].r;
  const row1 = (await db.query("select * from quotes where id=$1", [q])).rows[0];
  check("Diego marca respondida: queda Diego (nombre completo), su id y la fecha", r1.status === "respondida" && row1.responded_by === DIEGO && row1.responded_by_name === "Diego Hofer" && !!row1.responded_at && row1.confirmed_by === null);
  check("respondida NO es confirmada: sigue pendiente de confirmar", row1.status === "respondida" && row1.confirmed_at === null);
  const c1 = (await step(q, "confirm", CRIS)).rows[0].r;
  const row2 = (await db.query("select * from quotes where id=$1", [q])).rows[0];
  check("Cristóbal confirma: confirmó Cristóbal y SIGUE respondiendo Diego", c1.status === "confirmada" && row2.confirmed_by === CRIS && row2.confirmed_by_name === "Cristóbal Hofer" && !!row2.confirmed_at && row2.responded_by === DIEGO && row2.responded_by_name === "Diego Hofer");
  check("ambos ven los mismos datos (lectura con cada sesión)", (await as("authenticated", "select responded_by_name, confirmed_by_name from quotes where id=$1", [q], DIEGO)).rows[0].confirmed_by_name === "Cristóbal Hofer" && (await as("authenticated", "select responded_by_name from quotes where id=$1", [q], CRIS)).rows[0].responded_by_name === "Diego Hofer");
  const u = (await step(q, "unconfirm", DIEGO)).rows[0].r;
  check("quitar confirmación vuelve a respondida y conserva quién respondió", u.status === "respondida" && u.confirmed_by_name === null && u.responded_by_name === "Diego Hofer");
  const ro = (await step(q, "reopen", CRIS)).rows[0].r;
  check("volver a revisión limpia respuesta y confirmación", ro.status === "en_revision" && ro.responded_by_name === null && ro.confirmed_by_name === null);

  section("Acciones simultáneas / repetidas: nadie sobrescribe en silencio");
  const q2 = await mkQuote("HO-RACE");
  const first = (await step(q2, "respond", DIEGO)).rows[0].r;
  const second = (await step(q2, "respond", CRIS)).rows[0].r;
  check("Cristóbal responde después que Diego: 'already', NO pisa a Diego", first.outcome === "ok" && second.outcome === "already" && second.responded_by_name === "Diego Hofer" && (await db.query("select responded_by_name from quotes where id=$1", [q2])).rows[0].responded_by_name === "Diego Hofer");
  const t = await Promise.all([step(q2, "confirm", DIEGO), step(q2, "confirm", CRIS)]);
  const outs = t.map((x) => x.rows[0].r.outcome).sort().join();
  check("dos confirmaciones a la vez: una 'ok' y otra 'already', una sola persona registrada", outs === "already,ok" && (await db.query("select confirmed_by_name from quotes where id=$1", [q2])).rows[0].confirmed_by_name !== null);
  check("confirmar algo que no está respondido es un conflicto, no un cambio", (await step(await mkQuote("HO-CONF"), "confirm", DIEGO)).rows[0].r.outcome === "conflict");
  check("deshacer sobre un estado que ya cambió es conflicto", (await step(q2, "unreview", DIEGO)).rows[0].r.outcome === "conflict");

  section("Permisos (autorización en la base)");
  const q3 = await mkQuote("HO-PERM");
  check("quien no es staff no puede cambiar estados", /forbidden/.test((await step(q3, "respond", OUT)).err ?? ""));
  check("anon no puede ejecutar la función", !!(await step(q3, "respond", "", "en_revision", "anon")).err);
  check("acción inventada y cotización inexistente dan error", !!(await step(q3, "borrar", DIEGO)).err && !!(await step(crypto.randomUUID(), "respond", DIEGO)).err);
  check("un UPDATE directo de estado por staff es rechazado (solo la función)", /quote_step_required/.test((await as("authenticated", "update quotes set status='respondida' where id=$1", [q3], DIEGO)).err ?? ""));
  check("tampoco se puede falsear quién respondió con un UPDATE directo", /quote_step_required/.test((await as("authenticated", "update quotes set responded_by_name='Cristóbal Hofer', responded_by=$2 where id=$1", [q3, CRIS], DIEGO)).err ?? ""));
  check("editar otros campos con un UPDATE directo sigue funcionando", !(await as("authenticated", "update quotes set internal_note='x' where id=$1", [q3], DIEGO)).err);
  check("la edición completa (admin_update_quote) no toca estado ni responsables", await (async () => {
    const id = await mkQuote("HO-EDIT");
    await step(id, "respond", DIEGO);
    const r = await as("authenticated", "select admin_update_quote($1,'reparaciones','Cliente','56911112222',null,'BBCD12','Kia','Rio',2019,'Frenos','whatsapp',null,'n',1000)", [id], CRIS);
    const x = (await db.query("select status, responded_by_name from quotes where id=$1", [id])).rows[0];
    return !r.err && x.status === "respondida" && x.responded_by_name === "Diego Hofer";
  })());
  check("las antiguas siguen sin persona tras todo lo anterior", (await db.query("select count(*)::int n from quotes where id = any($1) and responded_by is null", [[legacy, legacy2]])).rows[0].n === 2);
  check("quitar a una persona de staff no borra lo que respondió (queda el nombre guardado)", await (async () => {
    await db.query("delete from staff where user_id=$1", [DIEGO]);
    const x = (await db.query("select responded_by, responded_by_name from quotes where id=$1", [q2])).rows[0];
    return x.responded_by === null && x.responded_by_name === "Diego Hofer";
  })());
}
