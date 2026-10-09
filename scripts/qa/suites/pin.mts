// Acceso con PIN (H&O Admin), sin tocar Supabase: hash y reglas del PIN, migración 0007 en un Postgres LOCAL (PGlite) y la lógica
// de autenticación + límites de intentos (con la función SQL real rate_limit_hit) incluida la concurrencia.
//   npm i --no-save @electric-sql/pglite
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { check, section, skip } from "../lib.mts";
import { generatePin, hashPin, isWeakPin, verifyPin } from "../../../src/lib/server/pin-hash.ts";
import { authenticatePin, LOGIN_LIMITS } from "../../../src/lib/server/pin-login.ts";

const ROOT = resolve(import.meta.dirname, "../../..");
const sql = (rel: string) => readFileSync(resolve(ROOT, rel), "utf8");
const MIGRATIONS = ["0001_ho_core", "0002_storage", "0003_create_appointment", "0004_create_quote", "0005_rate_limits", "0006_assignee", "0007_staff_pin"].map((m) => `supabase/migrations/${m}.sql`);
const DIEGO = "11111111-1111-1111-1111-111111111111";
const MARTIN = "22222222-2222-2222-2222-222222222222";

export async function run() {
  section("Hash y reglas del PIN");
  const h = await hashPin("48273916");
  check("el hash no contiene el PIN y tiene el formato scrypt$N$r$p$sal$hash", !h.includes("48273916") && /^scrypt\$16384\$8\$1\$[\w-]+\$[\w-]+$/.test(h));
  check("dos hashes del mismo PIN difieren (sal propia)", h !== (await hashPin("48273916")));
  check("PIN correcto verifica; incorrecto y hash corrupto no", (await verifyPin("48273916", h)) && !(await verifyPin("48273917", h)) && !(await verifyPin("48273916", "basura")) && !(await verifyPin("48273916", h.replace("$16384$", "$1048576$"))));
  check("rechaza lo que no son 8 dígitos", await Promise.all(["1234567", "123456789", "1234abcd", ""].map((p) => hashPin(p).then(() => false, () => true))).then((r) => r.every(Boolean)));
  check("PIN débiles detectados", ["12345678", "87654321", "11111111", "12121212", "48274827", "13579135", "00000000", "1234"].every(isWeakPin));
  check("PIN razonables aceptados", ["48273916", "73915284", "20917364"].every((p) => !isWeakPin(p)));
  check("generatePin: 8 dígitos, no débil, distintos entre sí", (() => { const s = new Set(Array.from({ length: 200 }, generatePin)); return s.size > 190 && [...s].every((p) => /^\d{8}$/.test(p) && !isWeakPin(p)); })());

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
  for (const m of MIGRATIONS) await db.exec(sql(m));
  const as = async (role: string, q: string, params: unknown[] = []) => { await db.exec(`set role ${role}`); try { const r = await db.query(q, params); await db.exec("reset role"); return { rows: r.rows as any[] }; } catch (e) { await db.exec("reset role"); return { err: (e as Error).message, rows: [] as any[] }; } };

  section("Migración 0007 (staff_pins) en Postgres local");
  check("se repite sin error (idempotente)", await db.exec(sql(MIGRATIONS[6])).then(() => true, () => false));
  await db.exec(`insert into auth.users values ('${DIEGO}'),('${MARTIN}'); insert into staff values ('${DIEGO}','diego@x.cl','Diego'),('${MARTIN}','martin@x.cl','Martin');
    insert into auth.sessions(user_id) values ('${DIEGO}'),('${DIEGO}'),('${MARTIN}');`);
  const dh = await hashPin("48273916"), mh = await hashPin("73915284");
  check("service_role guarda hashes", !(await as("service_role", "insert into staff_pins(user_id,pin_hash) values ($1,$2),($3,$4)", [DIEGO, dh, MARTIN, mh])).err);
  check("la base rechaza un PIN en texto plano (check de formato)", /check/i.test((await as("service_role", "insert into staff_pins(user_id,pin_hash) values ($1,$2) on conflict (user_id) do update set pin_hash=excluded.pin_hash", [MARTIN, "73915284"])).err ?? ""));
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`set request.uid = '${DIEGO}'`);
    check(`${role} no puede leer, escribir ni borrar staff_pins`, !!(await as(role, "select * from staff_pins")).err && !!(await as(role, "insert into staff_pins(user_id,pin_hash) values (gen_random_uuid(),'x')")).err && !!(await as(role, "update staff_pins set revoked_at=now()")).err && !!(await as(role, "delete from staff_pins")).err);
    check(`${role} no puede ejecutar revoke_staff_sessions`, !!(await as(role, "select revoke_staff_sessions($1)", [DIEGO])).err);
  }
  check("revoke_staff_sessions borra solo las sesiones de esa persona", (await as("service_role", "select revoke_staff_sessions($1) n", [DIEGO])).rows[0].n === 2 && (await db.query("select user_id from auth.sessions")).rows.map((r: any) => r.user_id).join() === MARTIN);

  section("Autenticación por PIN y límites de intentos");
  process.env.RATE_LIMIT_SALT = "sal-de-prueba";
  delete process.env.VERCEL;
  const fake = (over: { rpcError?: boolean; pinsError?: boolean } = {}) => ({
    rpc: async (fn: string, a: Record<string, unknown>) => {
      if (over.rpcError) return { data: null, error: { message: "boom" } };
      const r = await as("service_role", `select * from ${fn}($1,$2,$3)`, [a.p_key, a.p_limit, a.p_window_seconds]);
      return r.err ? { data: null, error: { message: r.err } } : { data: r.rows, error: null };
    },
    from: (_t: string) => ({
      select: () => ({
        is: async () => {
          if (over.pinsError) return { data: null, error: { message: "boom" } };
          const r = await as("service_role", "select p.user_id, p.pin_hash, jsonb_build_object('email', s.email) as staff from staff_pins p join staff s using (user_id) where p.revoked_at is null");
          return { data: r.rows, error: null };
        },
      }),
    }),
  }) as any;
  const req = (ip: string | null) => new Request("https://homotors.cl/api/admin/login", { method: "POST", headers: ip ? { "x-nf-client-connection-ip": ip } : {} });
  const ipN = (n: number) => `198.51.100.${n}`;

  const d1 = await authenticatePin(req(ipN(1)), fake(), "48273916");
  check("el PIN de Diego identifica a Diego", d1.ok && d1.userId === DIEGO && d1.email === "diego@x.cl");
  const m1 = await authenticatePin(req(ipN(2)), fake(), "73915284");
  check("el PIN de Martin identifica a Martin (sin elegir nombre ni correo)", m1.ok && m1.userId === MARTIN && m1.email === "martin@x.cl");
  const bad = await authenticatePin(req(ipN(3)), fake(), "00112233");
  check("PIN erróneo -> 401 sin datos de usuario", !bad.ok && bad.status === 401 && Object.keys(bad).join() === "ok,status");
  check("formato inválido -> 400", await Promise.all([undefined, 12345678, "1234", "abcdefgh", { a: 1 }].map((p) => authenticatePin(req(ipN(4)), fake(), p))).then((r) => r.every((x) => !x.ok && x.status === 400)));
  check("el PIN de Diego no abre la cuenta de Martin: identidades distintas", d1.ok && m1.ok && d1.userId !== m1.userId);

  await as("service_role", "update staff_pins set revoked_at = now() where user_id = $1", [DIEGO]);
  const rev = await authenticatePin(req(ipN(5)), fake(), "48273916");
  check("PIN revocado -> 401 (misma respuesta que uno incorrecto)", !rev.ok && rev.status === 401);
  const still = await authenticatePin(req(ipN(6)), fake(), "73915284");
  check("revocar a Diego no afecta a Martin", still.ok && still.userId === MARTIN);
  await as("service_role", "update staff_pins set revoked_at = null, pin_hash = $2 where user_id = $1", [DIEGO, await hashPin("20917364")]);
  check("cambiar el PIN de Diego: el viejo ya no sirve y el nuevo sí; Martin intacto", await Promise.all([authenticatePin(req(ipN(7)), fake(), "48273916"), authenticatePin(req(ipN(8)), fake(), "20917364"), authenticatePin(req(ipN(9)), fake(), "73915284")]).then(([a, b, c]) => !a.ok && b.ok && b.userId === DIEGO && c.ok && c.userId === MARTIN));
  await as("service_role", "update staff_pins set pin_hash = $2 where user_id = $1", [DIEGO, dh]);
  await as("service_role", "update staff_pins set pin_hash = $2 where user_id = $1", [MARTIN, dh]);
  const dup = await authenticatePin(req(ipN(10)), fake(), "48273916");
  check("si dos personas tuvieran el mismo PIN, no se concede a nadie", !dup.ok && dup.status === 401);
  await as("service_role", "update staff_pins set pin_hash = $2 where user_id = $1", [MARTIN, mh]);

  const burst = await Promise.all(Array.from({ length: 30 }, () => authenticatePin(req(ipN(20)), fake(), "00112233")));
  const through = burst.filter((r) => !r.ok && r.status === 401).length, blocked = burst.filter((r) => !r.ok && r.status === 429);
  check(`30 intentos SIMULTÁNEOS desde una IP: solo ${LOGIN_LIMITS.perIp[0].limit} llegan a probarse, el resto 429`, through === LOGIN_LIMITS.perIp[0].limit && blocked.length === 30 - through);
  check("el 429 trae Retry-After", blocked.every((r) => !r.ok && (r.retryAfter ?? 0) >= 1));
  const lock = await authenticatePin(req(ipN(20)), fake(), "48273916");
  check("bloqueada la IP, ni el PIN correcto entra", !lock.ok && lock.status === 429);
  const other = await authenticatePin(req(ipN(21)), fake(), "48273916");
  check("otra IP no queda bloqueada", other.ok);

  const g = await db.query("select hits from rate_limits where key like 'pin-login:1h:all%' order by window_start desc limit 1");
  const need = LOGIN_LIMITS.global.limit - Number(g.rows[0].hits);
  const flood = await Promise.all(Array.from({ length: need + 15 }, (_, i) => authenticatePin(req(ipN(100 + (i % 100))), fake(), "00112233")));
  check("tope GLOBAL: repartiendo las IP también se corta (429)", flood.some((r) => !r.ok && r.status === 429) && flood.filter((r) => !r.ok && r.status === 401).length === need);

  check("sin IP confiable falla cerrado (503), no prueba el PIN", await authenticatePin(req(null), fake(), "73915284").then((r) => !r.ok && r.status === 503));
  const salt = process.env.RATE_LIMIT_SALT; delete process.env.RATE_LIMIT_SALT;
  check("sin RATE_LIMIT_SALT falla cerrado (503)", await authenticatePin(req(ipN(40)), fake(), "73915284").then((r) => !r.ok && r.status === 503));
  process.env.RATE_LIMIT_SALT = salt;
  await db.exec("delete from rate_limits"); // el tope global ya se agotó arriba
  check("si la base del limitador falla -> 503", await authenticatePin(req(ipN(41)), fake({ rpcError: true }), "73915284").then((r) => !r.ok && r.status === 503));
  check("si no se pueden leer los PIN -> 503", await authenticatePin(req(ipN(42)), fake({ pinsError: true }), "73915284").then((r) => !r.ok && r.status === 503));
  await as("service_role", "delete from staff_pins");
  check("sin ningún PIN activo -> 401 (no concede)", await authenticatePin(req(ipN(43)), fake(), "73915284").then((r) => !r.ok && r.status === 401));
  const keys = (await db.query("select key from rate_limits where key like 'pin-login%'")).rows.map((r: any) => r.key as string);
  check("los contadores no contienen IP ni PIN en claro", keys.length > 0 && keys.every((k) => !/\d+\.\d+\.\d+\.\d+/.test(k) && !/(48273916|73915284|00112233)/.test(k)));
}
