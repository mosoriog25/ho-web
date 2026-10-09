// Gestión de los PIN personales de H&O Admin: crear/cambiar, revocar y ver el estado. NO corre solo: es manual y deliberado.
//
//   node --env-file=.env.local ./node_modules/tsx/dist/cli.mjs scripts/ops/staff-pin.mts status
//   node --env-file=.env.local ./node_modules/tsx/dist/cli.mjs scripts/ops/staff-pin.mts set diego@ejemplo.cl            (genera un PIN aleatorio)
//   node --env-file=.env.local ./node_modules/tsx/dist/cli.mjs scripts/ops/staff-pin.mts set diego@ejemplo.cl --prompt   (la persona escribe su PIN, oculto)
//   node --env-file=.env.local ./node_modules/tsx/dist/cli.mjs scripts/ops/staff-pin.mts revoke diego@ejemplo.cl
//
// * Necesita NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (de .env.local; nunca se imprimen).
// * En la base solo se guarda el hash (scrypt con sal propia). El PIN generado se muestra UNA sola vez en esta terminal.
// * `set` y `revoke` cierran las sesiones abiertas de esa persona (salvo `set --keep-sessions`). No tocan a las demás.
// * La identidad y los permisos (tabla staff) no cambian: revocar un PIN no borra a la persona.
import { createClient } from "@supabase/supabase-js";
import { createInterface } from "node:readline";
import { generatePin, hashPin, isWeakPin, PIN_RE, verifyPin } from "../../src/lib/server/pin-hash.ts";

const [cmd, emailArg, ...rest] = process.argv.slice(2);
const has = (f: string) => rest.includes(f);
const fail = (m: string): never => { console.error(`CANCELADO: ${m}`); process.exit(1); };

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) fail("faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY (usa --env-file=.env.local).");
const db = createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });

async function findStaff(email?: string) {
  if (!email) return fail("falta el correo de la persona (el de la tabla staff).");
  const { data, error } = await db.from("staff").select("user_id, email, display_name").eq("email", email.trim().toLowerCase()).maybeSingle();
  if (error) fail(`no se pudo leer staff: ${error.message}`);
  if (!data) fail("ese correo no está en la tabla staff.");
  return data!;
}

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const out = rl as unknown as { _writeToOutput: (s: string) => void };
    process.stdout.write(question);
    out._writeToOutput = () => {}; // no repetir lo que se escribe
    rl.question("", (a) => { rl.close(); process.stdout.write("\n"); resolve(a.trim()); });
  });
}

async function closeSessions(userId: string) {
  const { data, error } = await db.rpc("revoke_staff_sessions", { p_user_id: userId });
  if (error) console.error(`AVISO: no se pudieron cerrar las sesiones abiertas (${error.message}).`);
  else console.log(`Sesiones abiertas cerradas: ${data}.`);
}

if (cmd === "status") {
  const { data: staff, error } = await db.from("staff").select("user_id, email, display_name").order("display_name");
  if (error) fail(error.message);
  const { data: pins, error: e2 } = await db.from("staff_pins").select("user_id, set_at, revoked_at");
  if (e2) fail(e2.message);
  for (const s of staff ?? []) {
    const p = pins?.find((x) => x.user_id === s.user_id);
    console.log(`${s.display_name.padEnd(20)} ${s.email.padEnd(34)} ${!p ? "sin PIN" : p.revoked_at ? `REVOCADO ${p.revoked_at}` : `activo (desde ${p.set_at})`}`);
  }
} else if (cmd === "set") {
  const s = await findStaff(emailArg);
  const custom = has("--prompt");
  const pin = custom ? await askHidden(`PIN de 8 dígitos para ${s.display_name}: `) : generatePin();
  if (!PIN_RE.test(pin)) fail("el PIN debe tener exactamente 8 dígitos.");
  if (isWeakPin(pin)) fail("ese PIN es fácil de adivinar (secuencia, repetido o con muy pocos dígitos distintos). Elige otro.");
  const { data: others, error } = await db.from("staff_pins").select("user_id, pin_hash").is("revoked_at", null).neq("user_id", s.user_id);
  if (error) fail(error.message);
  for (const o of others ?? []) if (await verifyPin(pin, o.pin_hash)) fail("ese PIN ya lo usa otra persona. Cada persona debe tener el suyo.");
  const { error: up } = await db.from("staff_pins").upsert({ user_id: s.user_id, pin_hash: await hashPin(pin), set_at: new Date().toISOString(), revoked_at: null });
  if (up) fail(up.message);
  if (!has("--keep-sessions")) await closeSessions(s.user_id);
  console.log(`PIN de ${s.display_name} guardado (solo su hash).`);
  if (!custom) console.log(`\n  PIN de ${s.display_name}: ${pin}\n\nEntrégalo en persona o por un canal privado y bórralo de donde lo hayas copiado. No se puede volver a ver; si se pierde, se genera otro.`);
} else if (cmd === "revoke") {
  const s = await findStaff(emailArg);
  const { data, error } = await db.from("staff_pins").update({ revoked_at: new Date().toISOString() }).eq("user_id", s.user_id).select("user_id");
  if (error) fail(error.message);
  if (!data?.length) fail(`${s.display_name} no tiene PIN.`);
  await closeSessions(s.user_id);
  console.log(`PIN de ${s.display_name} revocado. Para volver a dar acceso: comando "set".`);
} else {
  fail("uso: staff-pin.mts status | set <correo> [--prompt] [--keep-sessions] | revoke <correo>");
}
