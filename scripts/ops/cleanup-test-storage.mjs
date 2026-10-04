#!/usr/bin/env node
// Limpieza de ARCHIVOS TEST del bucket privado quote-photos.  NO SE HA EJECUTADO.
//
// Por defecto es un ENSAYO (dry-run): solo muestra qué borraría. Para borrar de verdad hacen falta TRES cosas explícitas:
//   --before <fecha ISO>   corte: solo carpetas cuyos archivos son TODOS anteriores a esa fecha
//   --execute              salir del ensayo
//   --confirm BORRAR-ARCHIVOS-TEST
//
// Seguridad: solo toca carpetas quotes/<uuid>/ que NO tienen cotización (por eso se corre DESPUÉS de cleanup_test_data.sql).
// Una carpeta con cotización o con filas en quote_photos NUNCA se borra. Cualquier error de consulta aborta sin borrar nada.
//
// Uso (desde la raíz del proyecto; lee las claves de .env.local sin imprimirlas):
//   node --env-file=.env.local scripts/ops/cleanup-test-storage.mjs --before 2026-10-20T09:00:00-03:00
//   node --env-file=.env.local scripts/ops/cleanup-test-storage.mjs --before 2026-10-20T09:00:00-03:00 --execute --confirm BORRAR-ARCHIVOS-TEST
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const val = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };
const BUCKET = "quote-photos";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const fail = (m) => { console.error(`CANCELADO: ${m}`); process.exit(1); };

const beforeRaw = val("before");
if (!beforeRaw) fail("falta --before <fecha ISO> (lo anterior a esa fecha se considera TEST).");
const before = Date.parse(beforeRaw);
if (Number.isNaN(before)) fail("--before no es una fecha válida.");
if (before > Date.now()) fail("--before no puede estar en el futuro.");
const execute = flag("execute");
if (execute && val("confirm") !== "BORRAR-ARCHIVOS-TEST") fail("para borrar de verdad agrega --confirm BORRAR-ARCHIVOS-TEST.");
if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) fail("faltan variables de Supabase (usa --env-file=.env.local).");

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const bucket = db.storage.from(BUCKET);

// 1) carpetas (paginado). Un error aborta.
const ids = [];
for (let offset = 0; ; offset += 100) {
  const { data, error } = await bucket.list("quotes", { limit: 100, offset, sortBy: { column: "name", order: "asc" } });
  if (error) fail(`no se pudo listar quotes/: ${error.message}`);
  ids.push(...(data ?? []).map((f) => f.name).filter((n) => UUID.test(n)));
  if ((data ?? []).length < 100) break;
}
// 2) cotizaciones existentes. Un error aborta (si no, todo parecería huérfano).
const known = new Set();
for (let i = 0; i < ids.length; i += 100) {
  const { data, error } = await db.from("quotes").select("id").in("id", ids.slice(i, i + 100));
  if (error) fail(`no se pudo consultar quotes: ${error.message}`);
  (data ?? []).forEach((r) => known.add(r.id));
}

let folders = 0, files = 0, kept = 0;
console.log(`${execute ? "BORRANDO" : "ENSAYO (no se borra nada)"}: carpetas encontradas ${ids.length}, con cotización (se conservan) ${known.size}`);
for (const id of ids.filter((x) => !known.has(x))) {
  const { data: list, error: le } = await bucket.list(`quotes/${id}`, { limit: 100 });
  if (le || !list) fail(`no se pudo listar una carpeta: ${le?.message}`);
  const times = list.map((f) => Date.parse(f.created_at ?? f.updated_at ?? ""));
  if (list.length === 0 || times.some(Number.isNaN) || Math.max(...times) >= before) { kept++; continue; } // sin fecha confiable o posterior al corte
  const refs = await db.from("quote_photos").select("id").like("storage_path", `quotes/${id}/%`).limit(1);
  const q = await db.from("quotes").select("id").eq("id", id).limit(1);
  if (refs.error || q.error) fail("no se pudo verificar una carpeta antes de borrarla.");
  if ((refs.data?.length ?? 0) > 0 || (q.data?.length ?? 0) > 0) { kept++; continue; }
  console.log(`  ${execute ? "borra" : "borraría"} quotes/${id.slice(0, 8)}…/ (${list.length} archivos)`);
  if (execute) {
    const { error } = await bucket.remove(list.map((f) => `quotes/${id}/${f.name}`));
    if (error) fail(`no se pudo borrar una carpeta: ${error.message}`);
  }
  folders++; files += list.length;
}
console.log(`${execute ? "Borradas" : "Se borrarían"}: ${folders} carpetas, ${files} archivos. Conservadas: ${kept} + ${known.size} con cotización.`);
