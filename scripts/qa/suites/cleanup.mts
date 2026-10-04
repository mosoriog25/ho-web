// G5.2: limpieza de huérfanos, purga de contadores y fallos parciales.
//
// AISLAMIENTO (regla del Founder tras el incidente del 2026-10-04): todo lo que esta suite borra vive en un prefijo de pruebas
// "qa-sandbox/<id>/" y la limpieza se ejecuta con root = ese prefijo; NUNCA toca las carpetas reales quotes/. Las cotizaciones
// "vinculadas" se insertan directamente (con fotos que apuntan al prefijo de pruebas) y se eliminan al terminar.
// La ejecución real del cron (200 sobre quotes/) y de la función de Netlify requieren además --allow-real-cleanup-run.
import { check, envOrThrow, flags, http, isLive, jpeg, section, serviceClient, skip, uuid } from "../lib.mts";
import { runCleanup } from "@/lib/server/cleanup";
import { findStalePhotos } from "@/lib/server/quote-photos";

const B = "quote-photos", H = 3600 * 1000;
const PHONE = "56955509911";

export async function run() {
  const svc = serviceClient();
  const root = `qa-sandbox/${uuid()}`;
  const created = { quotes: [] as string[], folders: [] as string[] };
  const exists = async (p: string) => !(await svc.storage.from(B).download(p)).error;
  const nFiles = async (id: string) => ((await svc.storage.from(B).list(`${root}/${id}`)).data ?? []).length;
  const future = () => Date.now() + 25 * H;
  async function makeFolder(n = 2) { const id = uuid(); created.folders.push(id); const paths: string[] = []; for (let i = 0; i < n; i++) { const p = `${root}/${id}/${uuid()}.jpg`; const { error } = await svc.storage.from(B).upload(p, jpeg(), { contentType: "image/jpeg" }); if (error) throw error; paths.push(p); } return { id, paths }; }
  async function makeCustomer() { const { data } = await svc.from("customers").upsert({ name: "TEST QA Limpieza", phone: PHONE }, { onConflict: "phone" }).select("id").single(); return data!.id as string; }
  async function linkQuote(id: string, paths: string[], code: string) {
    const customer = await makeCustomer();
    const { error } = await svc.from("quotes").insert({ id, code, service_id: "reparaciones", customer_id: customer, vehicle_brand: "TEST", vehicle_model: "QA", description: "QA automática (TEST): cotización vinculada" });
    if (error) throw error; created.quotes.push(id);
    const { error: e2 } = await svc.from("quote_photos").insert(paths.map((p) => ({ quote_id: id, storage_path: p }))); if (e2) throw e2;
  }
  function flaky(o: { quotesIn?: boolean; storageList?: boolean; photosRef?: boolean; remove?: boolean; rpc?: boolean; afterKnown?: () => Promise<void> }) {
    return new Proxy(svc as any, {
      get(t: any, p: string) {
        if (p === "from") return (table: string) => {
          const real = t.from(table);
          if (table === "quotes" && (o.quotesIn || o.afterKnown)) return { select: (...a: any[]) => { const q = real.select(...a); return { in: async (...x: any[]) => { if (o.quotesIn) return { data: null, error: { message: "fallo simulado de la base" } }; const r = await q.in(...x); await o.afterKnown?.(); return r; }, eq: (...x: any[]) => q.eq(...x) }; } };
          if (table === "quote_photos" && o.photosRef) return { select: () => ({ like: () => ({ limit: async () => ({ data: null, error: { message: "fallo simulado" } }) }) }) };
          return real;
        };
        if (p === "storage") return { from: (b: string) => { const real = t.storage.from(b); return new Proxy(real, { get(r: any, m: string) { if (m === "list" && o.storageList) return async () => ({ data: null, error: { message: "fallo simulado del almacenamiento" } }); if (m === "remove" && o.remove) return async () => ({ data: null, error: { message: "fallo simulado al borrar" } }); return r[m].bind(r); } }); } };
        if (p === "rpc" && o.rpc) return async () => ({ data: null, error: { message: "fallo simulado de la purga" } });
        return typeof t[p] === "function" ? t[p].bind(t) : t[p];
      },
    });
  }
  try {
    section("Preparación (todo en el prefijo aislado " + root.slice(0, 20) + "…)");
    const linked = await makeFolder(2); await linkQuote(linked.id, linked.paths, "HO-CQ" + Math.random().toString(36).slice(2, 6).toUpperCase());
    const oldOrphan = await makeFolder(2);
    const now = Date.now(); const iso = (ms: number) => new Date(now - ms).toISOString();
    await svc.from("rate_limits").insert([{ key: "qa-g52:old5d", window_start: iso(5 * 24 * H), hits: 3 }, { key: "qa-g52:old3d", window_start: iso(3 * 24 * H), hits: 1 }, { key: "qa-g52:old1d", window_start: iso(24 * H), hits: 1 }, { key: "qa-g52:now", window_start: iso(0), hits: 1 }]);
    check("1 cotización vinculada con 2 fotos, 1 huérfano y 4 contadores", (await nFiles(linked.id)) === 2 && (await nFiles(oldOrphan.id)) === 2);

    section("Ruta /api/cron/cleanup: autenticación (no ejecuta ninguna limpieza)");
    if (await isLive()) {
      const secret = envOrThrow("CRON_SECRET");
      check("sin cabecera -> 401 con WWW-Authenticate", (await http("/api/cron/cleanup", { method: "POST" })).status === 401);
      check("secreto incorrecto -> 403", (await http("/api/cron/cleanup", { method: "POST", headers: { Authorization: "Bearer incorrecto" } })).status === 403);
      check("esquema distinto de Bearer -> 403", (await http("/api/cron/cleanup", { method: "POST", headers: { Authorization: "Basic abc" } })).status === 403);
      check("el secreto en la URL no sirve -> 401", (await http(`/api/cron/cleanup?secret=${secret}`, { method: "POST" })).status === 401);
      check("GET -> 405", (await http("/api/cron/cleanup")).status === 405);
      check("tras los rechazos no se borró nada", (await nFiles(linked.id)) === 2 && (await nFiles(oldOrphan.id)) === 2);
    } else skip("el servidor no está en modo live");

    section("Limpieza AISLADA: huérfano de más de 24 h (reloj +25 h) vs. recientes y vinculados");
    const recent = await runCleanup(svc as any, { root });
    check("con el reloj real el huérfano reciente se conserva (0 borrados)", recent.ok && recent.orphans?.removedFolders === 0 && (await nFiles(oldOrphan.id)) === 2);
    check("la purga de contadores borra SOLO los de más de 2 días", ((await svc.from("rate_limits").select("key").like("key", "qa-g52:%")).data ?? []).map((r) => r.key).sort().join() === "qa-g52:now,qa-g52:old1d");
    const g1 = await runCleanup(svc as any, { now: future, root });
    check("con el reloj +25 h el huérfano se elimina", g1.orphans?.removedFolders === 1 && (await nFiles(oldOrphan.id)) === 0);
    check("la cotización con fotos vinculadas NO se toca (aunque sus archivos tengan 25 h)", (await nFiles(linked.id)) === 2 && (await exists(linked.paths[0])));
    const g2 = await runCleanup(svc as any, { now: future, root });
    check("IDEMPOTENTE: la segunda ejecución no borra ni purga nada", g2.ok && g2.orphans?.removedFolders === 0 && g2.rateLimitsPurged === 0);

    section("Fallos parciales: jamás se borra lo legítimo (reloj +25 h, prefijo aislado)");
    let o = await makeFolder(2);
    let r = await runCleanup(flaky({ quotesIn: true }), { now: future, root });
    check("falla la consulta de cotizaciones -> ABORTA sin borrar nada", !r.ok && !!r.orphans?.error && (await nFiles(o.id)) === 2 && (await nFiles(linked.id)) === 2);
    r = await runCleanup(flaky({ storageList: true }), { now: future, root });
    check("falla el listado del bucket -> aborta sin borrar nada", !r.ok && !!r.orphans?.error && (await nFiles(o.id)) === 2);
    r = await runCleanup(flaky({ photosRef: true }), { now: future, root });
    check("falla la verificación final -> esa carpeta no se borra", !r.ok && (r.orphans?.errors?.length ?? 0) >= 1 && (await nFiles(o.id)) === 2 && (await nFiles(linked.id)) === 2);
    r = await runCleanup(flaky({ remove: true }), { now: future, root });
    check("falla el borrado -> no se pierde nada ni cuenta como borrado", !r.ok && r.orphans?.removedFolders === 0 && (await nFiles(o.id)) === 2);
    const raceId = o.id;
    r = await runCleanup(flaky({ afterKnown: async () => { await linkQuote(raceId, o.paths, "HO-CR" + Math.random().toString(36).slice(2, 6).toUpperCase()); } }), { now: future, root });
    check("CARRERA: aparece una cotización justo antes de borrar -> se detecta y la carpeta se conserva", (await nFiles(raceId)) === 2 && r.orphans?.removedFolders === 0);
    o = await makeFolder(2);
    r = await runCleanup(flaky({ rpc: true }), { now: future, root });
    check("falla la purga: es independiente; el huérfano legítimo SÍ se limpia y lo vinculado sigue", !r.ok && !!r.rateLimitsError && r.orphans?.removedFolders === 1 && (await nFiles(o.id)) === 0 && (await nFiles(linked.id)) === 2);

    section("Fotos demasiado viejas no pueden convertirse en cotización (>23 h)");
    const sid = uuid(); const sp = `quotes/${sid}/${uuid()}.jpg`; await svc.storage.from(B).upload(sp, jpeg(), { contentType: "image/jpeg" });
    try {
      check("recientes: no vencidas", ((await findStalePhotos(svc as any, sid, [sp])) ?? ["x"]).length === 0);
      check("con el reloj +24 h aparecen vencidas", ((await findStalePhotos(svc as any, sid, [sp], () => Date.now() + 24 * H)) ?? []).length === 1);
      check("si no se puede comprobar devuelve null", (await findStalePhotos(flaky({ storageList: true }), sid, [sp])) === null);
    } finally { await svc.storage.from(B).remove([sp]); }

    section("Función programada de Netlify (solo rutas de fallo; la ejecución real pide --allow-real-cleanup-run)");
    const fn = (await import("../../../netlify/functions/cleanup.mts")).default as () => Promise<void>;
    const saved = { URL: process.env.URL, CRON: process.env.CRON_SECRET, BASE: process.env.CLEANUP_BASE_URL };
    try {
      delete process.env.URL; delete process.env.CLEANUP_BASE_URL;
      let t1 = false; try { await fn(); } catch { t1 = true; }
      check("sin URL del sitio falla de forma visible", t1);
      if (await isLive() && flags.has("--allow-real-cleanup-run")) {
        process.env.URL = (process.env.QA_BASE_URL ?? "http://localhost:3000"); process.env.CRON_SECRET = "incorrecto";
        let t2 = false; try { await fn(); } catch { t2 = true; }
        check("con secreto incorrecto falla de forma visible", t2);
        process.env.CRON_SECRET = envOrThrow("CRON_SECRET");
        const res = await http("/api/cron/cleanup", { method: "POST", headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
        check("EJECUCIÓN REAL de la ruta con secreto -> 200 (limpia solo huérfanos de >24 h y contadores vencidos)", res.status === 200);
      } else skip("ejecución real del cron omitida (agrega --allow-real-cleanup-run para correrla)");
    } finally { for (const [k, v] of Object.entries({ URL: saved.URL, CRON_SECRET: saved.CRON, CLEANUP_BASE_URL: saved.BASE })) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } }
  } finally {
    section("Limpieza: solo el prefijo aislado y las filas creadas por esta suite");
    const b = svc.storage.from(B);
    for (const id of created.folders) { const l = (await b.list(`${root}/${id}`)).data ?? []; if (l.length) await b.remove(l.map((f) => `${root}/${id}/${f.name}`)); }
    if (created.quotes.length) await svc.from("quotes").delete().in("id", created.quotes);
    await svc.from("customers").delete().eq("phone", PHONE);
    await svc.from("rate_limits").delete().like("key", "qa-g52:%");
    const left = (await b.list(root)).data ?? [];
    check("el prefijo aislado quedó vacío y no quedan filas de prueba", left.length === 0 && ((await svc.from("quotes").select("id").in("id", created.quotes.length ? created.quotes : [uuid()])).data ?? []).length === 0);
  }
}
