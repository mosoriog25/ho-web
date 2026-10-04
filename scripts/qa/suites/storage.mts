// G4: URLs firmadas de subida, archivos falsos, subida incompleta, límites y privacidad del bucket.
// Escribe archivos TEST bajo quotes/<uuid>/ y los elimina por su ruta exacta al terminar (nunca hace una limpieza global).
import { anonClient, anonKey, check, fakeIp, http, isLive, jpeg, section, serviceClient, skip, supabaseUrl, uuid } from "../lib.mts";

const B = "quote-photos";

export async function run() {
  if (!(await isLive())) return skip("el servidor no está en modo live");
  const svc = serviceClient(), anon = anonClient();
  const touched = new Set<string>();           // rutas exactas subidas por esta suite
  let n = 100;
  const post = (path: string, body: unknown) => http(path, { method: "POST", ip: fakeIp(n++), body });
  const put = async (signedUrl: string, bytes: Uint8Array, type = "image/jpeg") => { const f = new FormData(); f.append("cacheControl", "3600"); f.append("", new Blob([bytes as BlobPart], { type })); return fetch(signedUrl, { method: "PUT", body: f, headers: { "x-upsert": "false" } }); };
  const exists = async (p: string) => !(await svc.storage.from(B).download(p)).error;
  const form = (quoteId: string | undefined, paths: string[]) => ({ quoteId, paths, serviceId: "reparaciones", customer: { name: "TEST QA Fotos", phone: "+56 9 5550 9903" }, vehicle: { brand: "TEST", model: "QA", plate: "" }, description: "QA automática (TEST): fotos" });
  try {
    section("Solicitud de URLs firmadas: límites");
    for (const [label, count] of [["0 fotos", 0], ["5 fotos", 5], ["texto", "a"], ["negativo", -1], ["decimal", 1.5]] as const) check(`count=${label} -> 400`, (await post("/api/quotes/uploads", { count })).status === 400);
    const ok4 = await post("/api/quotes/uploads", { count: 4 }); const up = await ok4.json();
    for (const u of up.uploads ?? []) touched.add(u.path);
    check("4 fotos -> 200, 4 URLs bajo quotes/<quoteId>/ y sin URLs públicas", ok4.status === 200 && up.uploads?.length === 4 && up.uploads.every((u: { path: string }) => new RegExp(`^quotes/${up.quoteId}/[0-9a-f-]{36}\\.jpg$`).test(u.path)) && !/object\/public/.test(JSON.stringify(up)));

    section("Subida con URL firmada");
    const u = up.uploads;
    check("JPEG válido se sube", (await put(u[0].signedUrl, jpeg(2000))).ok);
    check("la misma URL no sobrescribe", !(await put(u[0].signedUrl, jpeg(2000))).ok);
    check("imagen sobre el límite de 2 MB es rechazada por el bucket", !(await put(u[2].signedUrl, jpeg(2 * 1024 * 1024 + 4096))).ok);
    check("tipo declarado text/plain es rechazado", !(await put(u[3].signedUrl, new TextEncoder().encode("no es imagen"), "text/plain")).ok);
    check("la URL firmada no sirve para otra ruta", !(await put(u[3].signedUrl.replace(/quotes\/[^?]+\.jpg/, `quotes/${up.quoteId}/${uuid()}.jpg`), jpeg(2000))).ok);

    section("Finalizar: el servidor lee los bytes reales (no confía en el tipo declarado)");
    const q2 = await (await post("/api/quotes/uploads", { count: 2 })).json(); const p2: string[] = q2.uploads.map((x: { path: string }) => x.path); p2.forEach((p) => touched.add(p));
    await put(q2.uploads[0].signedUrl, jpeg(2000)); await put(q2.uploads[1].signedUrl, new TextEncoder().encode("texto disfrazado de jpg".repeat(40)));
    const f2 = await post("/api/quotes", form(q2.quoteId, p2));
    check("texto disfrazado de JPG -> 400, sin cotización y fotos borradas", f2.status === 400 && ((await svc.from("quotes").select("id").eq("id", q2.quoteId)).data ?? []).length === 0 && !(await exists(p2[0])) && !(await exists(p2[1])));
    const q3 = await (await post("/api/quotes/uploads", { count: 2 })).json(); const p3: string[] = q3.uploads.map((x: { path: string }) => x.path); p3.forEach((p) => touched.add(p));
    await put(q3.uploads[0].signedUrl, jpeg(2000));
    const f3 = await post("/api/quotes", form(q3.quoteId, p3));
    check("subida incompleta (falta 1 de 2) -> 400, sin cotización y la foto subida se borra", f3.status === 400 && ((await svc.from("quotes").select("id").eq("id", q3.quoteId)).data ?? []).length === 0 && !(await exists(p3[0])));
    check("5 rutas -> 400", (await post("/api/quotes", form(q3.quoteId, [1, 2, 3, 4, 5].map(() => `quotes/${q3.quoteId}/${uuid()}.jpg`)))).status === 400);
    check("ruta de OTRA cotización -> 400", (await post("/api/quotes", form(q3.quoteId, [`quotes/${uuid()}/${uuid()}.jpg`]))).status === 400);
    check("ruta con '..' -> 400", (await post("/api/quotes", form(q3.quoteId, [`quotes/${q3.quoteId}/../x.jpg`]))).status === 400);
    check("rutas sin quoteId -> 400", (await post("/api/quotes", form(undefined, [`quotes/${q3.quoteId}/${uuid()}.jpg`]))).status === 400);
    check("servicio no cotizable -> 400", (await post("/api/quotes", { ...form(undefined, []), serviceId: "mantencion" })).status === 400);
    const hp = await post("/api/quotes", { ...form(undefined, []), website: "http://spam" }); const hpj = await hp.json();
    check("honeypot lleno: responde 200 y NO guarda", hp.status === 200 && ((await svc.from("quotes").select("id").eq("code", hpj.code)).data ?? []).length === 0);

    section("Privacidad del bucket: sin sesión no se enumera ni se lee");
    check("anon no puede listar el bucket", !!(await anon.storage.from(B).list("quotes")).error || ((await anon.storage.from(B).list("quotes")).data ?? []).length === 0);
    check("anon no puede descargar", !!(await anon.storage.from(B).download(u[0].path)).error);
    const sg = await anon.storage.from(B).createSignedUrl(u[0].path, 60); check("anon no puede firmar una URL de lectura", !!sg.error || !sg.data?.signedUrl);
    check("la URL pública del archivo no sirve", !(await fetch(`${supabaseUrl()}/storage/v1/object/public/${B}/${u[0].path}`)).ok);
    check("la URL de objeto sin firma no sirve", !(await fetch(`${supabaseUrl()}/storage/v1/object/${B}/${u[0].path}`)).ok);
    void anonKey;
  } finally {
    section("Limpieza: solo las rutas exactas que subió esta suite");
    const paths = [...touched]; for (let i = 0; i < paths.length; i += 20) await svc.storage.from(B).remove(paths.slice(i, i + 20));
    await svc.from("customers").delete().eq("phone", "56955509903");
    let left = 0; for (const p of paths) if (await exists(p)) left++;
    check("no quedan archivos de esta suite", left === 0, `${left}`);
  }
}
