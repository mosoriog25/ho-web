import "server-only";
import type { ServiceClient } from "@/lib/supabase/service";

// Fotos de cotización en el bucket PRIVADO `quote-photos`. Nunca hay una URL pública: el navegador del cliente sube con
// una URL firmada de subida (de un solo archivo y ruta fija) y el Admin lee con URLs firmadas de lectura de corta duración.

export const QUOTE_BUCKET = "quote-photos";
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // igual que file_size_limit del bucket (0002_storage.sql)
const MIN_PHOTO_BYTES = 500;
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

export const isUuid = (v: unknown): v is string => typeof v === "string" && new RegExp(`^${UUID}$`).test(v);
/** Ruta permitida: quotes/<id de la cotización>/<uuid>.jpg (la ruta fija a qué cotización pertenece la foto). */
export const photoPathOk = (quoteId: string, path: unknown): path is string =>
  typeof path === "string" && new RegExp(`^quotes/${quoteId}/${UUID}\\.jpg$`).test(path);

/**
 * El bucket solo restringe el tipo que DECLARA el cliente. Aquí se lee el archivo real y se exige que sea un JPEG:
 * tamaño razonable, inicio FF D8 FF y fin FF D9. Devuelve las rutas inválidas o ausentes.
 */
export async function findBadPhotos(db: ServiceClient, paths: string[]): Promise<string[]> {
  const bad: string[] = [];
  await Promise.all(
    paths.map(async (path) => {
      const { data, error } = await db.storage.from(QUOTE_BUCKET).download(path);
      if (error || !data) return void bad.push(path); // no existe (subida incompleta)
      const b = new Uint8Array(await data.arrayBuffer());
      const jpeg = b.length >= MIN_PHOTO_BYTES && b.length <= MAX_PHOTO_BYTES && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff && b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9;
      if (!jpeg) bad.push(path);
    }),
  );
  return bad;
}

export async function removePhotos(db: ServiceClient, paths: string[]): Promise<void> {
  if (!paths.length) return;
  await db.storage.from(QUOTE_BUCKET).remove(paths);
}

/** Edad mínima para considerar huérfana una carpeta (el Founder aprobó 24 h). */
export const ORPHAN_MIN_AGE_MS = 24 * 60 * 60 * 1000;
/** Al enviar una cotización se rechazan fotos subidas hace más de esto. Menor que la edad de limpieza: así una carpeta que la
 *  limpieza pueda borrar ya no puede convertirse en cotización (no hay carrera entre "enviar" y "limpiar"). */
export const PHOTO_MAX_AGE_AT_SUBMIT_MS = 23 * 60 * 60 * 1000;

const LIST_PAGE = 100;
const MAX_FOLDERS_LISTED = 2000; // tope por pasada
const MAX_REMOVALS_PER_RUN = 50; // el resto se limpia en la pasada siguiente

/**
 * ¿Alguna foto declarada se subió hace demasiado? Devuelve las rutas vencidas, o null si no se pudo comprobar
 * (en ese caso se sigue: la limpieza vuelve a verificar antes de borrar y exige 24 h).
 */
export async function findStalePhotos(db: ServiceClient, quoteId: string, paths: string[], now: () => number = Date.now): Promise<string[] | null> {
  const { data, error } = await db.storage.from(QUOTE_BUCKET).list(`quotes/${quoteId}`, { limit: 20 });
  if (error || !data) return null;
  const created = new Map(data.map((f) => [`quotes/${quoteId}/${f.name}`, Date.parse(f.created_at ?? f.updated_at ?? "")]));
  return paths.filter((p) => {
    const t = created.get(p);
    return t !== undefined && !Number.isNaN(t) && now() - t > PHOTO_MAX_AGE_AT_SUBMIT_MS;
  });
}

export type OrphanCleanupResult = {
  foldersListed: number;
  orphanCandidates: number;
  removedFolders: number;
  removedFiles: number;
  skipped: number;
  errors: string[];
};

/**
 * Limpia subidas HUÉRFANAS: carpetas quotes/<id>/ que no tienen cotización (el cliente subió y nunca envió, o falló).
 *
 * SEGURIDAD (nunca borrar lo legítimo):
 *  - Si falla CUALQUIER consulta que decide qué carpetas son huérfanas (listar el bucket o preguntar qué cotizaciones
 *    existen) se ABORTA antes de borrar nada (lanza un error). Jamás se decide "huérfana" sin certeza.
 *  - Solo se consideran carpetas con nombre UUID. Una carpeta es huérfana solo si no existe la cotización con ese id.
 *  - Justo antes de borrar una carpeta se vuelve a comprobar: sin cotización Y sin filas en quote_photos que apunten a ella.
 *  - Solo se borra si TODOS sus archivos tienen fecha confiable y el más reciente es más viejo que `olderThanMs`.
 *  - Un error en una carpeta la deja intacta y sigue con las demás (nunca se borra "por si acaso").
 *  - `now` y `root` se pueden inyectar SOLO para pruebas: `root` aísla la limpieza en un prefijo de pruebas (p. ej. "qa-sandbox/<id>")
 *    para que una prueba jamás pueda tocar las carpetas reales de quotes/. En producción son el reloj real y "quotes".
 */
export async function cleanupOrphanUploads(db: ServiceClient, olderThanMs: number = ORPHAN_MIN_AGE_MS, now: () => number = Date.now, root: string = "quotes"): Promise<OrphanCleanupResult> {
  if (!/^[a-z0-9][a-z0-9/_-]*$/.test(root) || root.endsWith("/") || root.includes("//")) throw new Error("raíz de limpieza no válida");
  const bucket = db.storage.from(QUOTE_BUCKET);
  const result: OrphanCleanupResult = { foldersListed: 0, orphanCandidates: 0, removedFolders: 0, removedFiles: 0, skipped: 0, errors: [] };

  // 1) Carpetas existentes (paginado). Un error aquí aborta.
  const ids: string[] = [];
  for (let offset = 0; offset < MAX_FOLDERS_LISTED; offset += LIST_PAGE) {
    const { data, error } = await bucket.list(root, { limit: LIST_PAGE, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw new Error(`no se pudo listar ${root}/: ${error.message}`);
    const names = (data ?? []).map((f) => f.name);
    ids.push(...names.filter(isUuid));
    if (names.length < LIST_PAGE) break;
  }
  result.foldersListed = ids.length;

  // 2) Cotizaciones que existen. Un error aquí también aborta (si no, TODAS parecerían huérfanas).
  const known = new Set<string>();
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db.from("quotes").select("id").in("id", ids.slice(i, i + 100));
    if (error) throw new Error(`no se pudo consultar quotes: ${error.message}`);
    (data ?? []).forEach((r) => known.add(r.id as string));
  }
  const orphans = ids.filter((id) => !known.has(id));
  result.orphanCandidates = orphans.length;

  // 3) Cada candidata, con verificación final antes de borrar.
  for (const id of orphans) {
    if (result.removedFolders >= MAX_REMOVALS_PER_RUN) {
      result.skipped++;
      continue;
    }
    try {
      const { data: files, error: listError } = await bucket.list(`${root}/${id}`, { limit: 20 });
      if (listError || !files) {
        result.skipped++;
        result.errors.push(`no se pudo listar una carpeta: ${listError?.message ?? "sin datos"}`);
        continue;
      }
      if (files.length === 0) {
        result.skipped++;
        continue;
      }
      const times = files.map((f) => Date.parse(f.created_at ?? f.updated_at ?? ""));
      if (times.some((t) => Number.isNaN(t)) || now() - Math.max(...times) < olderThanMs) {
        result.skipped++; // sin fecha confiable, o demasiado reciente: no se toca
        continue;
      }
      const [quote, refs] = await Promise.all([
        db.from("quotes").select("id").eq("id", id).limit(1),
        db.from("quote_photos").select("id").like("storage_path", `${root}/${id}/%`).limit(1),
      ]);
      if (quote.error || refs.error) {
        result.skipped++;
        result.errors.push("no se pudo verificar una carpeta antes de borrarla");
        continue;
      }
      if ((quote.data?.length ?? 0) > 0 || (refs.data?.length ?? 0) > 0) {
        result.skipped++; // apareció una cotización o una foto vinculada: se conserva
        continue;
      }
      const { error: removeError } = await bucket.remove(files.map((f) => `${root}/${id}/${f.name}`));
      if (removeError) {
        result.skipped++;
        result.errors.push(`no se pudo borrar una carpeta: ${removeError.message}`);
        continue;
      }
      result.removedFolders++;
      result.removedFiles += files.length;
    } catch (e) {
      result.skipped++;
      result.errors.push(e instanceof Error ? e.message : "error inesperado en una carpeta");
    }
  }
  return result;
}
