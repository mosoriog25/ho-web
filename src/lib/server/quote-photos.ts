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

/**
 * Limpia subidas HUÉRFANAS: carpetas quotes/<id>/ que no tienen cotización (el cliente subió y nunca envió, o falló).
 * Solo borra carpetas SIN fila en `quotes` y cuyo archivo más reciente es más viejo que `olderThanMs`.
 * Una cotización guardada jamás se toca. Tope de 500 carpetas por pasada.
 */
export async function cleanupOrphanUploads(db: ServiceClient, olderThanMs: number): Promise<{ checked: number; removedFolders: number; removedFiles: number }> {
  const bucket = db.storage.from(QUOTE_BUCKET);
  const { data: folders } = await bucket.list("quotes", { limit: 500 });
  const ids = (folders ?? []).map((f) => f.name).filter(isUuid);
  const known = new Set<string>();
  for (let i = 0; i < ids.length; i += 100) {
    const { data } = await db.from("quotes").select("id").in("id", ids.slice(i, i + 100));
    (data ?? []).forEach((r) => known.add(r.id as string));
  }
  let removedFolders = 0;
  let removedFiles = 0;
  for (const id of ids.filter((x) => !known.has(x))) {
    const { data: files } = await bucket.list(`quotes/${id}`, { limit: 20 });
    const list = files ?? [];
    const newest = Math.max(0, ...list.map((f) => Date.parse(f.created_at ?? f.updated_at ?? "") || 0));
    if (list.length === 0 || Date.now() - newest < olderThanMs) continue;
    await bucket.remove(list.map((f) => `quotes/${id}/${f.name}`));
    removedFolders++;
    removedFiles += list.length;
  }
  return { checked: ids.length, removedFolders, removedFiles };
}
