// Runner de QA. Uso (desde la raíz del proyecto):  npm run qa -- [suite ...] [--flags]
// Sin suites: corre solo las SEGURAS (no escriben nada). Las que escriben exigen --allow-writes. Ver README.md.
import { baseUrl, flags, stats, suiteNames, targetAllowsWrites } from "./lib.mts";

type Suite = { file: string; desc: string; needs: string[]; safe: boolean };
const suites: Record<string, Suite> = {
  headers: { file: "./suites/headers.mts", desc: "cabeceras de seguridad, CSP y caché (solo HTTP)", needs: [], safe: true },
  readonly: { file: "./suites/readonly.mts", desc: "regresión G2/G3 de solo lectura", needs: [], safe: true },
  "sql-local": { file: "./suites/sql-local.mts", desc: "migraciones y SQL de limpieza en un Postgres LOCAL (PGlite), sin tocar Supabase", needs: [], safe: true },
  pin: { file: "./suites/pin.mts", desc: "acceso con PIN: hash, migración 0007 y límites de intentos en un Postgres LOCAL (PGlite), sin tocar Supabase", needs: [], safe: true },
  "manual-push": { file: "./suites/manual-push.mts", desc: "cotizaciones manuales y avisos push: validación, migración 0008, RLS, eventos y despachador con emisor SIMULADO en un Postgres LOCAL (PGlite)", needs: [], safe: true },
  "quote-tracking": { file: "./suites/quote-tracking.mts", desc: "seguimiento de cotizaciones: migración 0009, quién respondió/confirmó, concurrencia y pestañas, en un Postgres LOCAL (PGlite)", needs: [], safe: true },
  attentions: { file: "./suites/attentions.mts", desc: "Agenda de Atenciones: zona horaria/horario de verano, estadísticas, búsqueda, calendario y API demo (sin red)", needs: [], safe: true },
  ratelimit: { file: "./suites/ratelimit.mts", desc: "límites por IP, Retry-After, concurrencia y privacidad (escribe solo contadores)", needs: ["--allow-writes"], safe: false },
  flows: { file: "./suites/flows.mts", desc: "1 reserva y 1 cotización TEST de punta a punta (se eliminan al terminar)", needs: ["--allow-writes"], safe: false },
  storage: { file: "./suites/storage.mts", desc: "G4: URLs firmadas, archivos falsos, subida incompleta, privacidad del bucket", needs: ["--allow-writes"], safe: false },
  "netlify-ip": { file: "./suites/netlify-ip.mts", desc: "G5.3: la IP del límite no se puede falsificar (solo contra un branch deploy de Netlify; escribe contadores)", needs: ["--allow-writes"], safe: false },
  cleanup: { file: "./suites/cleanup.mts", desc: "G5.2: limpieza en un prefijo AISLADO (qa-sandbox), fallos parciales, cron", needs: ["--allow-writes"], safe: false },
  "attentions-live": { file: "./suites/attentions-live.mts", desc: "Agenda de Atenciones contra Supabase REAL (requiere migración 0007 aplicada; crea y elimina datos TEST)", needs: ["--allow-writes", "--allow-auth-links"], safe: false },
  tasks: { file: "./suites/tasks.mts", desc: "Tareas y notificaciones: recordatorios idempotentes (espejo del SQL), orden, mis tareas y API demo (sin red)", needs: [], safe: true },
  "tasks-live": { file: "./suites/tasks-live.mts", desc: "Tareas y notificaciones contra Supabase REAL (requiere migración 0008 y QA_STAFF_EMAIL; crea y elimina datos TEST)", needs: ["--allow-writes", "--allow-auth-links"], safe: false },
  "admin-e2e": { file: "./suites/admin-e2e.mts", desc: "G3: acciones del Admin con una sesión de staff real (crea y elimina datos TEST)", needs: ["--allow-writes", "--allow-auth-links"], safe: false },
};

const wanted = suiteNames.length ? suiteNames : Object.keys(suites).filter((k) => suites[k].safe);
const unknown = wanted.filter((n) => !suites[n]);
if (unknown.length) {
  console.error(`Suite desconocida: ${unknown.join(", ")}. Disponibles: ${Object.keys(suites).join(", ")}`);
  process.exit(2);
}

console.log(`QA H&O · servidor bajo prueba: ${baseUrl}`);
console.log(`Supabase: ${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "(sin configurar)").replace(/^https:\/\/([a-z0-9]{4})[a-z0-9]*/, "https://$1…")}`);
console.log(`Suites: ${wanted.join(", ")}${suiteNames.length ? "" : "  (solo las seguras; ver README para las que escriben)"}`);

let skipped = 0;
for (const name of wanted) {
  const s = suites[name];
  const missing = s.needs.filter((f) => !flags.has(f));
  console.log(`\n══════ ${name}: ${s.desc}`);
  if (missing.length) {
    console.log(`NO SE EJECUTA: requiere ${missing.join(" ")} (autorización explícita).`);
    skipped++;
    continue;
  }
  if (!s.safe) {
    const t = targetAllowsWrites();
    if (!t.ok) {
      console.log(`NO SE EJECUTA: ${t.why}.`);
      skipped++;
      continue;
    }
  }
  try {
    const mod = await import(s.file);
    await mod.run();
  } catch (e) {
    stats.fails++;
    console.log(`FAIL la suite "${name}" terminó con una excepción: ${(e as Error).message}`);
  }
}
console.log(`\nRESULTADO: ${stats.checks} comprobaciones, ${stats.fails} fallo(s)${skipped ? `, ${skipped} suite(s) sin ejecutar por falta de autorización` : ""}`);
process.exit(stats.fails ? 1 : skipped && suiteNames.length ? 3 : 0);
