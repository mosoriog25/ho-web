// Tareas y notificaciones contra Supabase REAL, con el código REAL del Admin (createLiveAdminApi / fetchAdminSnapshot) y sesiones de staff
// verdaderas (RLS). Requiere la migración 0008 YA aplicada (si no, se salta). REQUIERE --allow-writes --allow-auth-links y QA_STAFF_EMAIL
// (cuenta de staff indicada por el Founder). Un enlace de acceso por sesión, SIN enviar correo. Solo crea tareas TEST (título "TEST QA ...")
// y sus avisos; al terminar elimina SOLO lo que creó (por id). Para probar permisos entre personas usa a QA_STAFF_EMAIL y, si se indica,
// QA_STAFF_EMAIL_2 (otra cuenta de staff); sin la segunda, esas comprobaciones se omiten.
import { createLiveAdminApi, fetchAdminSnapshot } from "@/lib/data/live-admin";
import { addMinutesIso } from "@/lib/attention-time";
import { HoApiError } from "@/lib/data/types";
import { anonClient, check, fakeIp, http, isLive, section, serviceClient, skip } from "../lib.mts";

export async function run() {
  if (!(await isLive())) return skip("el servidor no está en modo live");
  const svc = serviceClient();
  const probe = await svc.from("tasks").select("id").limit(1);
  if (probe.error) return skip(`la tabla tasks no existe todavía (migración 0008 sin aplicar): ${probe.error.code}`);
  const email = process.env.QA_STAFF_EMAIL;
  if (!email) return skip("falta QA_STAFF_EMAIL en el entorno");
  const email2 = process.env.QA_STAFF_EMAIL_2;
  const created = { taskIds: [] as string[] };
  const rejects = async (p: Promise<unknown>) => { try { await p; return null; } catch (e) { return e as Error; } };
  const others = async () => JSON.stringify(((await svc.from("tasks").select("id,status,updated_at").not("id", "in", `(${created.taskIds.map((i) => `"${i}"`).join(",") || '"00000000-0000-0000-0000-000000000000"'})`).order("id")).data ?? []));
  const before = await others();
  const publicBefore = await Promise.all(["/", "/agendar", "/cotizar"].map(async (p) => (await http(p, { ip: fakeIp(90) })).status));
  const login = async (mail: string) => {
    const row = (await svc.from("staff").select("user_id,role,display_name").eq("email", mail).maybeSingle()).data;
    if (!row) return null;
    const link = await svc.auth.admin.generateLink({ type: "magiclink", email: mail });
    const db = anonClient();
    const ver = await db.auth.verifyOtp({ token_hash: link.data?.properties?.hashed_token ?? "", type: "magiclink" });
    return ver.data.session ? { db, id: row.user_id as string, role: row.role as string } : null;
  };
  try {
    section("0. Sesión(es) de staff real (sin enviar correo)");
    const A = await login(email);
    check("sesión de la cuenta QA_STAFF_EMAIL", !!A);
    if (!A) return;
    const B = email2 ? await login(email2) : null;
    if (email2) check("sesión de la segunda cuenta", !!B);

    section("1. Lectura y rol");
    const snap0 = await fetchAdminSnapshot(A.db);
    check("el Admin ve Tareas (tasksReady), su identidad y su rol", snap0.tasksReady === true && snap0.me?.id === A.id && snap0.me.role === A.role, `rol ${A.role}`);

    const apiA = createLiveAdminApi({ db: () => A.db, snapshot: async () => fetchAdminSnapshot(A.db), after: async () => {} });
    const find = async (title: string) => (await svc.from("tasks").select("*").eq("title", title).maybeSingle()).data;

    section("2. Crear (atómico) y asignar");
    const due = addMinutesIso(new Date().toISOString(), 3 * 24 * 60);
    const title = `TEST QA tarea ${Math.random().toString(36).slice(2, 6)}`;
    await apiA.createTask({ title, description: "QA automática (TEST)", dueAt: due, priority: "alta", reminderOffsets: [1440, 60, 0], assignees: B ? [A.id, B.id] : [A.id] });
    const t = await find(title);
    if (t) created.taskIds.push(t.id);
    check("persiste con creador, prioridad, fecha y recordatorios", !!t && t.created_by === A.id && t.priority === "alta" && t.status === "pendiente" && t.reminder_offsets.length === 3);
    if (!t) return;
    const asg = (await svc.from("task_assignees").select("user_id").eq("task_id", t.id)).data ?? [];
    check("los responsables quedaron registrados", asg.length === (B ? 2 : 1));
    const bad = await rejects(apiA.createTask({ title: "TEST QA sin responsable válido", priority: "normal", reminderOffsets: [], assignees: ["11111111-9999-9999-9999-999999999999"] }));
    check("un responsable inexistente falla y NO deja tarea a medias", bad instanceof HoApiError && (await find("TEST QA sin responsable válido")) === null);

    section("3. Estados, edición y concurrencia");
    const snap1 = await fetchAdminSnapshot(A.db);
    const mineT = snap1.tasks.find((x) => x.id === t.id)!;
    check("aparece en el snapshot con sus responsables", !!mineT && mineT.assignees.length === (B ? 2 : 1) && mineT.dueAt !== undefined);
    await apiA.setTaskStatus(t.id, "en_proceso", mineT.updatedAt);
    let row = (await svc.from("tasks").select("status,updated_at,completed_at").eq("id", t.id).single()).data!;
    check("en proceso persiste", row.status === "en_proceso" && row.completed_at === null);
    const stale = await rejects(apiA.setTaskStatus(t.id, "completada", mineT.updatedAt));
    check("un cambio con datos desactualizados falla con 'conflict' y NO pisa", stale instanceof HoApiError && stale.code === "conflict" && (await find(title))?.status === "en_proceso");
    await apiA.updateTask(t.id, { title: title + " editada", priority: "urgente" }, row.updated_at);
    check("editar persiste (título y prioridad)", (await find(title + " editada"))?.priority === "urgente");
    row = (await svc.from("tasks").select("status,updated_at,completed_at").eq("id", t.id).single()).data!;
    await apiA.setTaskStatus(t.id, "completada", row.updated_at);
    const done = (await svc.from("tasks").select("completed_at,completed_by").eq("id", t.id).single()).data!;
    check("completar fija el cierre en el servidor (fecha y quién)", !!done.completed_at && done.completed_by === A.id);

    section("4. Notificaciones y recordatorios (idempotentes)");
    const gen1 = (await svc.rpc("generate_task_reminders", { p_now: addMinutesIso(due, -60 * 24 + 1) })).data as number;
    check("el generador crea el aviso de 24 h solo para tareas abiertas (la completada no)", gen1 >= 0 && ((await svc.from("notifications").select("id").eq("task_id", t.id).eq("kind", "task_reminder")).data ?? []).length === 0);
    await apiA.setTaskStatus(t.id, "pendiente");
    const n1 = (await svc.rpc("generate_task_reminders", { p_now: addMinutesIso(due, -60 * 24 + 1) })).data as number;
    const n2 = (await svc.rpc("generate_task_reminders", { p_now: addMinutesIso(due, -60 * 24 + 1) })).data as number;
    const cnt = async () => ((await svc.from("notifications").select("id").eq("task_id", t.id).eq("kind", "task_reminder")).data ?? []).length;
    check("tarea abierta: crea el aviso de 24 h y repetir NO duplica", n1 >= 1 && n2 === 0 && (await cnt()) === asg.length);
    check("las demás ventanas (1 h y al momento) también se generan una sola vez", ((await svc.rpc("generate_task_reminders", { p_now: addMinutesIso(due, 1) })).data as number) >= 2 * asg.length && ((await svc.rpc("generate_task_reminders", { p_now: addMinutesIso(due, 1) })).data as number) === 0 && (await cnt()) === 3 * asg.length);
    const snapN = await fetchAdminSnapshot(A.db);
    check("la campanita muestra los avisos propios y el contador", snapN.notifications.some((x) => x.taskId === t.id && x.kind === "task_reminder") && snapN.unreadCount >= 1);
    const first = snapN.notifications.find((x) => x.taskId === t.id)!;
    await apiA.markNotificationsRead([first.id]);
    check("marcar como leída persiste", ((await svc.from("notifications").select("read_at").eq("id", first.id).single()).data?.read_at ?? null) !== null);

    section("5. Permisos");
    const anon = anonClient();
    check("anon no ve tareas, asignaciones ni notificaciones, ni ejecuta create_task ni el generador", ((await anon.from("tasks").select("id")).data ?? []).length === 0 && ((await anon.from("notifications").select("id")).data ?? []).length === 0 && !!(await anon.rpc("create_task", { p_title: "x" })).error && !!(await anon.rpc("generate_task_reminders")).error);
    check("el staff NO puede borrar tareas ni notificaciones desde el cliente", (await (async () => { const r = await A.db.from("tasks").delete().eq("id", t.id).select("id"); return !!r.error || (r.data ?? []).length === 0; })()) && (await find(title + " editada")) !== null && (await (async () => { const r = await A.db.from("notifications").delete().eq("id", first.id).select("id"); return !!r.error || (r.data ?? []).length === 0; })()));
    check("el staff no puede crear notificaciones a mano ni el generador (service role)", !!(await A.db.from("notifications").insert({ user_id: A.id, kind: "task_reminder", title: "falso", dedupe_key: "qa-falso" })).error && !!(await A.db.rpc("generate_task_reminders")).error);
    if (B) {
      const apiB = createLiveAdminApi({ db: () => B.db, snapshot: async () => fetchAdminSnapshot(B.db), after: async () => {} });
      const priv = `TEST QA privada ${Math.random().toString(36).slice(2, 6)}`;
      await apiA.createTask({ title: priv, priority: "normal", reminderOffsets: [], assignees: [A.id] });
      const pt = await find(priv); if (pt) created.taskIds.push(pt.id);
      const seenByB = (await fetchAdminSnapshot(B.db)).tasks;
      check("la otra cuenta ve la tarea compartida; la privada solo si es owner", seenByB.some((x) => x.id === t.id) && (B.role === "owner" ? seenByB.some((x) => x.id === pt?.id) : !seenByB.some((x) => x.id === pt?.id)), `rol ${B.role}`);
      if (B.role !== "owner" && pt) {
        const mod = await B.db.from("tasks").update({ status: "cancelada" }).eq("id", pt.id).select("id");
        check("quien no ve una tarea no puede modificarla", ((mod.data ?? []).length === 0) && (await find(priv))?.status === "pendiente");
      }
      const ed = await rejects(apiB.updateTask(t.id, { title: "hack" }));
      check("un asignado que no creó la tarea no puede editar sus datos (solo el estado)", B.role === "owner" || ed instanceof HoApiError);
      const nB = (await fetchAdminSnapshot(B.db)).notifications;
      check("cada cuenta ve únicamente sus propias notificaciones", nB.every((x) => !snapN.notifications.some((y) => y.id === x.id)) || nB.length === 0);
    }

    section("6. La web pública sigue igual");
    const publicAfter = await Promise.all(["/", "/agendar", "/cotizar"].map(async (p) => (await http(p, { ip: fakeIp(91) })).status));
    const av = await http(`/api/availability?qa=${Date.now()}`, { ip: fakeIp(92) });
    check("/, /agendar y /cotizar responden igual y /api/availability no expone tareas", publicAfter.join() === publicBefore.join() && av.status === 200 && !/task|tarea|notific/i.test(await av.text()));
  } finally {
    section("Limpieza: solo lo creado por esta suite");
    if (created.taskIds.length) {
      await svc.from("notifications").delete().in("task_id", created.taskIds);
      await svc.from("task_assignees").delete().in("task_id", created.taskIds);
      await svc.from("tasks").delete().in("id", created.taskIds);
    }
    check("las demás tareas quedaron idénticas", (await others()) === before);
    check("no quedó ninguna tarea ni aviso TEST", created.taskIds.length === 0 || (((await svc.from("tasks").select("id").in("id", created.taskIds)).data ?? []).length === 0 && ((await svc.from("notifications").select("id").in("task_id", created.taskIds)).data ?? []).length === 0));
  }
}
