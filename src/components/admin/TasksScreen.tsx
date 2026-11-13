"use client";

import { useEffect, useMemo, useState } from "react";
import { CaretLeft, CaretRight, MagnifyingGlass, Plus } from "@phosphor-icons/react";
import { TaskCard } from "./task-ui";
import TaskDetail from "./TaskDetail";
import TaskFormSheet from "./TaskFormSheet";
import { useMe } from "./useMe";
import { EmptyState, ErrorState, LoadingState, PageHeader, SectionTitle, btnPrimary } from "./ui";
import { AGENDA_TZ, isoToWall } from "@/lib/attention-time";
import { addMonths, monthGrid } from "@/lib/attentions";
import { formatDateLong, nowInZone } from "@/lib/chile-time";
import { useAdminData } from "@/lib/data/use-admin";
import type { Task, TaskStatus } from "@/lib/data/types";
import { TASK_STATUSES, groupByStatus, isOpen, matchesTask, mine, sortTasks, taskStatusLabel, tasksOnDay } from "@/lib/tasks";

type Tab = "mias" | "lista" | "tablero" | "calendario";
const TABS: [Tab, string][] = [["mias", "Mis tareas"], ["lista", "Lista"], ["tablero", "Tablero"], ["calendario", "Calendario"]];
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Scope = "abiertas" | TaskStatus | "todas";

export default function TasksScreen() {
  const data = useAdminData();
  const me = useMe();
  const [tab, setTab] = useState<Tab>("mias");
  const [scope, setScope] = useState<Scope>("abiertas");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Las notificaciones abren la tarea con #<id> (o con un evento si ya estamos aquí).
  useEffect(() => {
    const fromHash = () => { const h = window.location.hash.slice(1); if (h) setOpenId(h); };
    const onOpen = (e: Event) => setOpenId((e as CustomEvent<string>).detail);
    fromHash();
    window.addEventListener("hashchange", fromHash);
    window.addEventListener("ho-open-task", onOpen);
    return () => { window.removeEventListener("hashchange", fromHash); window.removeEventListener("ho-open-task", onOpen); };
  }, []);
  const close = () => { setOpenId(null); if (window.location.hash) window.history.replaceState(null, "", window.location.pathname); };

  const visible = useMemo(() => data.tasks.filter((t) => matchesTask(t, query)), [data.tasks, query]);
  if (!data.ready) return <LoadingState />;
  if (!data.tasksReady) return <ErrorState title="Las tareas aún no están activas" text="Falta ejecutar la migración 0008 en la base de datos (supabase/migrations/0008_tasks.sql). El resto del Admin funciona normal." />;

  const scoped = (list: Task[]) => sortTasks(list.filter((t) => (scope === "todas" ? true : scope === "abiertas" ? isOpen(t) : t.status === scope)));
  const none = data.tasks.length === 0;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Tareas">
        <button type="button" onClick={() => setCreating(true)} className={btnPrimary + " !min-h-12 !w-auto !px-4 !text-base"}><Plus size={20} weight="bold" aria-hidden="true" /> Nueva tarea</button>
      </PageHeader>

      <div role="tablist" aria-label="Vista de tareas" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {TABS.map(([t, label]) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`press min-h-12 rounded-lg border-2 px-2 text-base font-bold ${tab === t ? "border-carbon bg-carbon text-white" : "border-steel bg-white text-carbon"}`}>{label}</button>)}
      </div>

      <label className="relative block">
        <span className="sr-only">Buscar tareas</span>
        <MagnifyingGlass size={20} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-graphite" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por título, descripción o dirección" className="block min-h-12 w-full rounded-lg border-2 border-steel bg-white pl-11 pr-4 text-base text-carbon placeholder:text-graphite/70 focus:border-carbon" />
      </label>

      {none ? (
        <EmptyState title="Aún no hay tareas" text="Crea una tarea, asígnala a quien corresponda y recibirá un aviso en la campanita.">
          <button type="button" onClick={() => setCreating(true)} className={btnPrimary + " !w-auto !px-6"}><Plus size={20} weight="bold" aria-hidden="true" /> Nueva tarea</button>
        </EmptyState>
      ) : (
        <>
          {tab === "mias" && <Mine tasks={visible} me={me} onOpen={setOpenId} />}
          {tab === "lista" && (
            <>
              <div role="group" aria-label="Filtrar por estado" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                {(["abiertas", ...TASK_STATUSES.filter((s) => s !== "pendiente" && s !== "en_proceso"), "todas"] as Scope[]).map((s) => (
                  <button key={s} type="button" aria-pressed={scope === s} onClick={() => setScope(s)} className={`press min-h-12 shrink-0 lg:min-h-10 rounded-full border-2 px-4 text-sm font-bold ${scope === s ? "border-carbon bg-carbon text-white" : "border-steel bg-white"}`}>{s === "abiertas" ? "Abiertas" : s === "todas" ? "Todas" : taskStatusLabel[s]}</button>
                ))}
              </div>
              {scoped(visible).length === 0 ? <EmptyState title="Ninguna tarea coincide" /> : <ul className="grid gap-3 md:grid-cols-2">{scoped(visible).map((t) => <li key={t.id}><TaskCard t={t} onOpen={setOpenId} /></li>)}</ul>}
            </>
          )}
          {tab === "tablero" && <Board tasks={visible} onOpen={setOpenId} />}
          {tab === "calendario" && <TasksCalendar tasks={visible} onOpen={setOpenId} />}
        </>
      )}

      <TaskDetail id={openId} onClose={close} />
      <TaskFormSheet open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

function Mine({ tasks, me, onOpen }: { tasks: Task[]; me: string | null; onOpen: (id: string) => void }) {
  const now = nowInZone(AGENDA_TZ);
  const all = mine(tasks, me);
  const open = sortTasks(all.filter(isOpen));
  const overdue = open.filter((t) => t.dueAt && isoToWall(t.dueAt).date + isoToWall(t.dueAt).time < now.date + now.time);
  const today = open.filter((t) => t.dueAt && !overdue.includes(t) && isoToWall(t.dueAt).date === now.date);
  const later = open.filter((t) => t.dueAt && !overdue.includes(t) && !today.includes(t));
  const undated = open.filter((t) => !t.dueAt);
  const done = all.filter((t) => t.status === "completada").sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? "")).slice(0, 5);
  const section = (title: string, list: Task[], attention?: boolean) => list.length > 0 && (
    <section className="flex flex-col gap-3" aria-label={title}>
      <SectionTitle count={list.length} attention={attention}>{title}</SectionTitle>
      <ul className="grid gap-3 md:grid-cols-2">{list.map((t) => <li key={t.id}><TaskCard t={t} onOpen={onOpen} /></li>)}</ul>
    </section>
  );
  if (all.length === 0) return <EmptyState title="No tienes tareas asignadas" text="Cuando alguien te asigne una tarea, aparecerá aquí y en la campanita." />;
  return (
    <div className="flex flex-col gap-6">
      {section("Vencidas", overdue, true)}
      {section("Hoy", today)}
      {section("Próximas", later)}
      {section("Sin fecha", undated)}
      {open.length === 0 && <p className="text-base text-graphite">No tienes tareas abiertas. Buen trabajo.</p>}
      {section("Completadas recientemente", done)}
    </div>
  );
}

function Board({ tasks, onOpen }: { tasks: Task[]; onOpen: (id: string) => void }) {
  const g = groupByStatus(tasks);
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {TASK_STATUSES.map((s) => (
        <section key={s} aria-label={taskStatusLabel[s]} className="flex min-w-0 flex-col gap-3 rounded-xl bg-mist/40 p-3">
          <SectionTitle count={g[s].length}>{taskStatusLabel[s]}</SectionTitle>
          {g[s].length === 0 ? <p className="px-1 py-3 text-sm text-graphite">Nada aquí.</p> : <ul className="flex flex-col gap-3">{g[s].map((t) => <li key={t.id}><TaskCard t={t} onOpen={onOpen} /></li>)}</ul>}
        </section>
      ))}
    </div>
  );
}

function TasksCalendar({ tasks, onOpen }: { tasks: Task[]; onOpen: (id: string) => void }) {
  const today = nowInZone(AGENDA_TZ).date;
  const [date, setDate] = useState(today);
  const [sel, setSel] = useState(today);
  const days = monthGrid(date);
  const byDay = (d: string) => tasksOnDay(tasks, d);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <button type="button" aria-label="Mes anterior" onClick={() => setDate(addMonths(date, -1))} className="press inline-flex size-12 items-center justify-center rounded-lg border-2 border-steel bg-white"><CaretLeft size={22} weight="bold" /></button>
        <h2 className="font-display text-xl font-extrabold">{cap(MONTHS[+date.slice(5, 7) - 1])} {date.slice(0, 4)}</h2>
        <button type="button" aria-label="Mes siguiente" onClick={() => setDate(addMonths(date, 1))} className="press inline-flex size-12 items-center justify-center rounded-lg border-2 border-steel bg-white"><CaretRight size={22} weight="bold" /></button>
      </div>
      <div className="overflow-hidden rounded-xl border border-mist bg-white">
        <div className="grid grid-cols-7 border-b border-mist bg-warm text-center text-[0.75rem] font-bold uppercase tracking-[0.08em] text-graphite">{WEEKDAYS.map((w) => <p key={w} className="py-2">{w}</p>)}</div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const n = byDay(d).length;
            const open = byDay(d).filter(isOpen).length;
            return (
              <button key={d} type="button" onClick={() => setSel(d)} aria-pressed={sel === d} aria-label={`${formatDateLong(d)}: ${n} ${n === 1 ? "tarea" : "tareas"}`} className={`press min-h-14 border-b border-r border-mist p-1 text-center hover:bg-warm ${d.slice(0, 7) === date.slice(0, 7) ? "" : "bg-warm/60 text-steel"} ${sel === d ? "outline outline-2 -outline-offset-2 outline-carbon" : ""}`}>
                <span className={`inline-grid size-7 place-items-center rounded-full text-sm font-extrabold ${d === today ? "bg-orange text-carbon" : ""}`}>{+d.slice(8)}</span>
                {n > 0 && <span className="mt-0.5 flex justify-center gap-0.5" aria-hidden="true">{Array.from({ length: Math.min(n, 3) }).map((_, i) => <span key={i} className={`size-2 rounded-[2px] border-2 ${i < open ? "border-carbon" : "border-steel"}`} />)}</span>}
              </button>
            );
          })}
        </div>
      </div>
      <SectionTitle count={byDay(sel).length}>{cap(formatDateLong(sel))}</SectionTitle>
      {byDay(sel).length === 0 ? <p className="text-base text-graphite">No hay tareas este día.</p> : <ul className="grid gap-3 md:grid-cols-2">{sortTasks(byDay(sel)).map((t) => <li key={t.id}><TaskCard t={t} onOpen={onOpen} /></li>)}</ul>}
      <button type="button" onClick={() => { setDate(today); setSel(today); }} className="press self-start text-base font-bold underline decoration-orange decoration-2 underline-offset-4">Ir a hoy</button>
    </div>
  );
}
