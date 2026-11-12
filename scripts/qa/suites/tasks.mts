// Tareas y notificaciones: lógica pura (orden, "mis tareas", recordatorios idempotentes, espejo del SQL) y API demo. Sin red.
// Uso: npm run qa -- tasks
import { addMinutesIso, wallToIso } from "@/lib/attention-time";
import type { ReminderOffset, Task } from "@/lib/data/types";
import { computeReminders, groupByStatus, isOpen, isOverdue, matchesTask, mine, sortTasks } from "@/lib/tasks";
import { check, section } from "../lib.mts";

const H = 3600e3, MIN = 60e3;
const T0 = Date.parse("2030-06-17T12:00:00Z");
const iso = (ms: number) => new Date(ms).toISOString();
const task = (id: string, o: Partial<Task> = {}): Task & { remindersFrom?: string } => ({ id, title: `Tarea ${id}`, priority: "normal", status: "pendiente", reminderOffsets: [1440, 60, 0] as ReminderOffset[], assignees: ["u1"], createdAt: iso(T0), updatedAt: iso(T0), remindersFrom: iso(T0), ...o });

export async function run() {
  section("Recordatorios: espejo exacto de generate_task_reminders (mismos casos que sql-local)");
  const R = task("r", { dueAt: iso(T0 + 25 * H), assignees: ["u1", "u2"] });
  const at = (ms: number, tasks = [R]) => computeReminders(tasks, ms);
  check("aún no es momento: 0", at(T0).length === 0);
  check("a 24 h de la hora: 1 aviso por asignado (2)", at(T0 + H + MIN).length === 2 && at(T0 + H + MIN).every((r) => r.offset === 1440));
  check("la clave de duplicado es estable (misma llamada = mismas claves) y distinta por tipo", new Set(at(T0 + 25 * H).map((r) => `${r.userId}|${r.dedupeKey}`)).size === 6 && JSON.stringify(at(T0 + H + MIN)) === JSON.stringify(at(T0 + H + MIN)));
  check("a 1 h y al momento llegan los otros; en total 3 por persona", at(T0 + 25 * H).filter((r) => r.userId === "u1").length === 3);
  check("pasadas más de 2 h de la hora: ya no se avisa", at(T0 + 25 * H + 2 * H + MIN).length === 0 && at(T0 + 25 * H + 2 * H).length === 6);
  const late = task("l", { dueAt: iso(T0 + 30 * MIN) });
  check("tarea creada con 30 min de margen: no manda el de 24 h ni el de 1 h (serían del pasado)", at(T0 + 10 * MIN, [late]).length === 0 && at(T0 + 31 * MIN, [late]).map((r) => r.offset).join() === "0");
  const moved = task("m", { dueAt: iso(T0 + 3 * 24 * H), remindersFrom: iso(T0 + 31 * MIN) });
  check("reprogramar: claves nuevas (otra hora) y se reinicia el origen", at(T0 + 3 * 24 * H + MIN, [moved]).length === 3 && at(T0 + 3 * 24 * H + MIN, [moved])[0].dedupeKey !== at(T0 + 31 * MIN, [late])[0].dedupeKey);
  check("tareas completadas, canceladas o sin fecha no avisan", at(T0 + 2 * H, [task("c", { status: "cancelada", dueAt: iso(T0 + H) }), task("d", { status: "completada", dueAt: iso(T0 + H) }), task("e")]).length === 0);
  check("recordatorios desactivados: sin avisos", at(T0 + 25 * H, [task("n", { dueAt: iso(T0 + H), reminderOffsets: [] })]).length === 0 && at(T0 + H, [task("o", { dueAt: iso(T0 + H), reminderOffsets: [0] })]).length === 1);
  const D = task("a", { dueAt: iso(T0 + 2 * H), assignees: ["u1"] });
  check("quien se asigna tarde no recibe avisos anteriores a su asignación", computeReminders([D], T0 + 100 * MIN, { "a:u1": iso(T0 + 90 * MIN) }).length === 0 && computeReminders([D], T0 + 2 * H + MIN, { "a:u1": iso(T0 + 90 * MIN) }).length === 1);
  check("el título del aviso dice cuándo es", at(T0 + 25 * H).map((r) => r.title.split(":")[0]).sort().join("|") === "Ahora|Ahora|En 1 hora|En 1 hora|En 24 horas|En 24 horas");
  const chile = computeReminders([task("z", { dueAt: wallToIso("2030-12-18", "10:30"), reminderOffsets: [0] })], Date.parse(wallToIso("2030-12-18", "10:31")))[0];
  check("el cuerpo muestra la hora de Chile (verano), no UTC", chile?.body === "18-12-2030 10:30");

  section("Orden, 'mis tareas' y búsqueda");
  const L = [task("a", { priority: "baja" }), task("b", { dueAt: iso(T0 + 2 * H), priority: "normal" }), task("c", { dueAt: iso(T0 + H), priority: "normal" }), task("d", { dueAt: iso(T0 + H), priority: "urgente" }), task("e", { status: "completada", dueAt: iso(T0 - H) })];
  check("abiertas primero; con fecha antes que sin fecha; por hora y luego prioridad", sortTasks(L).map((t) => t.id).join("") === "dcbae");
  check("vencida solo si está abierta y la hora ya pasó", isOverdue(L[2], T0 + 2 * H) && !isOverdue(L[4], T0 + 2 * H) && !isOverdue(L[0], T0 + 2 * H) && isOpen(L[0]));
  check("'mis tareas' filtra por responsable y sin sesión no devuelve nada", mine([task("1", { assignees: ["u1"] }), task("2", { assignees: ["u2"] }), task("3", { assignees: ["u1", "u2"] })], "u1").map((t) => t.id).join("") === "13" && mine(L, null).length === 0);
  check("tablero agrupa por estado", groupByStatus(L).completada.length === 1 && groupByStatus(L).pendiente.length === 4);
  check("búsqueda sin tildes ni mayúsculas, en título, descripción y dirección", matchesTask(task("x", { title: "Retirar repuesto", address: "Av. Providencia 123" }), "providencia") && matchesTask(task("y", { title: "Reparación", description: "cambio de pastillas" }), "reparacion pastillas") && !matchesTask(task("z"), "inexistente"));

  section("API demo: crear, avisar, editar, estado, conflicto y notificaciones");
  const mem = new Map<string, string>(); mem.set("ho-demo-user", "Diego");
  (globalThis as any).window = { localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) }, dispatchEvent: () => true, addEventListener() {}, removeEventListener() {} };
  const { demoAdminApi, runDemoReminders } = await import("@/lib/data/demo-admin");
  const { readStore } = await import("@/lib/data/demo-store");
  const due = addMinutesIso(new Date().toISOString(), 30);
  await demoAdminApi.createTask({ title: "  Retirar repuesto ", dueAt: due, priority: "alta", reminderOffsets: [0], assignees: ["Diego", "Cristóbal"] });
  const t1 = readStore().tasks[0];
  check("crea la tarea limpia (título recortado), pendiente, con responsables", t1.title === "Retirar repuesto" && t1.status === "pendiente" && t1.assignees.length === 2);
  check("avisa de la asignación a Cristóbal y NO a quien la creó", readStore().notifications.filter((n) => n.kind === "task_assigned").map((n) => n.userId).join() === "Cristóbal");
  check("el recordatorio 'al momento' llega cuando corresponde y una sola vez", runDemoReminders(Date.parse(due) - 10 * MIN) === 0 && runDemoReminders(Date.parse(due) + MIN) === 2 && runDemoReminders(Date.parse(due) + 2 * MIN) === 0 && readStore().notifications.filter((n) => n.kind === "task_reminder").length === 2);
  await new Promise((r) => setTimeout(r, 5));
  await demoAdminApi.updateTask(t1.id, { assignees: ["Diego", "Cristóbal"], priority: "urgente" }, t1.updatedAt);
  check("editar no reavisa a quien ya estaba asignado", readStore().tasks[0].priority === "urgente" && readStore().notifications.filter((n) => n.kind === "task_assigned").length === 1);
  const stale = await demoAdminApi.setTaskStatus(t1.id, "en_proceso", t1.updatedAt).then(() => null, (e) => e);
  check("cambio con datos desactualizados (otra sesión se adelantó): conflicto, no pisa", stale?.code === "conflict" && readStore().tasks[0].status === "pendiente");
  await demoAdminApi.setTaskStatus(t1.id, "completada");
  check("completar fija la hora de cierre; reabrir la borra", !!readStore().tasks[0].completedAt && (await demoAdminApi.setTaskStatus(t1.id, "pendiente"), readStore().tasks[0].completedAt === undefined));
  const cr = readStore().notifications.find((n) => n.userId === "Cristóbal")!;
  await demoAdminApi.markNotificationsRead("all"); // Diego marca las suyas
  check("cada persona marca solo las suyas como leídas", readStore().notifications.filter((n) => n.userId === "Diego").every((n) => n.readAt) && !readStore().notifications.find((n) => n.id === cr.id)!.readAt);
  delete (globalThis as any).window;
}
