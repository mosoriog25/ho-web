"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { CalendarBlank, CaretLeft, CaretRight, CheckSquare, MagnifyingGlass } from "@phosphor-icons/react";
import AttentionDetail from "./AttentionDetail";
import TaskDetail from "./TaskDetail";
import { Avatars, PriorityChip, TaskStatusChip } from "./task-ui";
import { AttentionChip, attentionTone } from "./attention-ui";
import { EmptyState, ErrorState, LoadingState, PlateChip, btnOutline, cleanName } from "./ui";
import { serviceById } from "@/config/services";
import { AGENDA_TZ } from "@/lib/attention-time";
import { ATTENTION_STATUSES, addMonths, attentionLabel, computeStats, filterViews, isCancelled, layoutDay, monthGrid, weekDays, type AttentionView } from "@/lib/attentions";
import { addDays, formatDateLong, formatDayShort, nowInZone } from "@/lib/chile-time";
import type { AttentionStatus, Task } from "@/lib/data/types";
import { dueWall, matchesTask, taskStatusLabel } from "@/lib/tasks";
import { useAdminData } from "@/lib/data/use-admin";

type View = "month" | "week" | "day";
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const HOUR_PX = 64;
const hh = (m: number) => String(Math.floor(m / 60)).padStart(2, "0");

const subscribeWide = (cb: () => void) => {
  const mq = window.matchMedia("(min-width: 768px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const useWide = () => useSyncExternalStore(subscribeWide, () => window.matchMedia("(min-width: 768px)").matches, () => false);

function rangeLabel(view: View, date: string): string {
  if (view === "month") return `${cap(MONTHS[+date.slice(5, 7) - 1])} ${date.slice(0, 4)}`;
  if (view === "day") return cap(formatDateLong(date));
  const [a, b] = [weekDays(date)[0], weekDays(date)[6]];
  const fa = formatDayShort(a);
  const fb = formatDayShort(b);
  return fa.month === fb.month ? `${fa.day} – ${fb.day} ${fb.month}` : `${fa.day} ${fa.month} – ${fb.day} ${fb.month}`;
}

function Stat({ n, label, short, tone }: { n: number; label: string; short?: string; tone?: AttentionStatus }) {
  return (
    <div className="min-w-0 rounded-xl border border-mist bg-white px-2 py-2.5 sm:px-3 sm:py-3">
      <p className="flex items-center gap-1.5 font-display text-[1.5rem] sm:gap-2 sm:text-[2rem] font-extrabold leading-none tracking-[-0.03em]">
        {tone && <span aria-hidden="true" className={`size-2.5 rounded-full ${attentionTone[tone].dot}`} />}
        {n}
      </p>
      <p className="mt-1 truncate text-[0.6875rem] font-bold uppercase leading-tight tracking-[0.03em] text-graphite sm:mt-1.5 sm:text-[0.8125rem] sm:tracking-[0.05em]">{short ? <><span className="sm:hidden">{short}</span><span className="max-sm:hidden">{label}</span></> : label}</p>
    </div>
  );
}

/** Tarjeta de una atención. `compact` para la semana y el mes. */
function Card({ v, onSelect, compact }: { v: AttentionView; onSelect: (id: string) => void; compact?: boolean }) {
  const { a, quote } = v;
  const tone = attentionTone[a.status];
  const svc = quote ? serviceById(quote.serviceId)?.title : undefined;
  const vehicle = quote?.vehicle?.brand ? `${quote.vehicle.brand} ${quote.vehicle.model ?? ""}`.trim() : "";
  const name = quote ? cleanName(quote.customer.name) : "Cotización no disponible";
  const label = `${v.time}, ${name}${vehicle ? `, ${vehicle}` : ""}, ${attentionLabel[a.status]}`;
  return (
    <button type="button" onClick={() => onSelect(a.id)} aria-label={label} title={label} className={`press block h-full w-full overflow-hidden rounded-lg border border-mist border-l-[5px] text-left ${tone.card} ${isCancelled(a.status) ? "opacity-75" : ""} ${compact ? "px-1.5 py-1" : "px-4 py-3"}`}>
      {compact ? (
        <>
          <span className="block text-[0.75rem] font-extrabold leading-tight">{v.time}</span>
          <span className="line-clamp-2 break-words text-[0.75rem] font-bold leading-tight">{name}</span>
          {(vehicle || quote?.vehicle?.plate) && <span className="block truncate text-[0.6875rem] leading-tight text-graphite">{quote?.vehicle?.plate ?? vehicle}</span>}
          <span className="sr-only">{attentionLabel[a.status]}</span>
        </>
      ) : (
        <>
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-display text-xl font-extrabold leading-none">{v.time}<span className="text-base font-semibold text-graphite"> – {v.endTime}</span></span>
            <AttentionChip status={a.status} small />
          </span>
          <span className={`mt-2 block text-lg font-extrabold leading-tight ${isCancelled(a.status) ? "line-through decoration-2" : ""}`}>{name}</span>
          {(vehicle || svc) && <span className="block text-base text-graphite">{[vehicle, svc].filter(Boolean).join(" · ")}</span>}
          {quote?.vehicle?.plate && <span className="mt-1.5 block"><PlateChip plate={quote.vehicle.plate} /></span>}
        </>
      )}
    </button>
  );
}

// ---------------------------------------------------------------- elementos del calendario: atenciones Y tareas
type CalItem = { id: string; kind: "att" | "task"; date: string; startMin: number; endMin: number; v?: AttentionView; t?: Task };
const itemKey = (i: CalItem) => `${i.kind}:${i.id}`;
const cancelledAtt = (i: CalItem) => i.kind === "att" && isCancelled(i.v!.a.status);

/** Una tarea en el calendario: trazo punteado, icono de check y gris neutro (las atenciones llevan barra de color y estado). */
function TaskBlock({ t, onSelect, compact }: { t: Task; onSelect: (id: string) => void; compact?: boolean }) {
  const w = dueWall(t)!;
  const closed = t.status === "completada";
  const label = `Tarea, ${w.time}, ${t.title}, ${taskStatusLabel[t.status]}`;
  return (
    <button type="button" onClick={() => onSelect(t.id)} aria-label={label} title={label} className={`press block h-full w-full overflow-hidden rounded-lg border-2 border-dashed border-steel bg-white text-left ${closed ? "opacity-70" : ""} ${compact ? "px-1.5 py-1" : "px-4 py-3"}`}>
      {compact ? (
        <>
          <span className="flex items-center gap-1 text-[0.75rem] font-extrabold leading-tight"><CheckSquare size={12} weight="bold" aria-hidden="true" className="shrink-0" />{w.time}</span>
          <span className={`line-clamp-2 break-words text-[0.75rem] font-bold leading-tight ${closed ? "line-through" : ""}`}>{t.title}</span>
        </>
      ) : (
        <>
          <span className="flex flex-wrap items-center justify-between gap-2"><span className="inline-flex items-center gap-1.5 font-display text-xl font-extrabold leading-none"><CheckSquare size={20} weight="bold" aria-hidden="true" />{w.time}</span><span className="flex gap-1.5"><TaskStatusChip status={t.status} small />{t.priority !== "normal" && <PriorityChip priority={t.priority} small />}</span></span>
          <span className={`mt-2 block text-lg font-extrabold leading-tight ${t.status === "cancelada" || closed ? "line-through decoration-2" : ""}`}>{t.title}</span>
          <span className="mt-1 block text-base text-graphite">Tarea · <Avatars ids={t.assignees} /></span>
        </>
      )}
    </button>
  );
}

function ItemView({ i, onSelect, onSelectTask, compact }: { i: CalItem; onSelect: (id: string) => void; onSelectTask: (id: string) => void; compact?: boolean }) {
  return i.kind === "att" ? <Card v={i.v!} onSelect={onSelect} compact={compact} /> : <TaskBlock t={i.t!} onSelect={onSelectTask} compact={compact} />;
}

// ---------------------------------------------------------------- vista mensual
function MonthView({ date, items, today, onPick }: { date: string; items: CalItem[]; today: string; onPick: (d: string) => void }) {
  const days = monthGrid(date);
  const byDay = useMemo(() => {
    const m = new Map<string, CalItem[]>();
    for (const i of items) m.set(i.date, [...(m.get(i.date) ?? []), i]);
    for (const l of m.values()) l.sort((a, b) => a.startMin - b.startMin);
    return m;
  }, [items]);
  return (
    <div className="overflow-hidden rounded-xl border border-mist bg-white">
      <div className="grid grid-cols-7 border-b border-mist bg-warm text-center text-[0.75rem] font-bold uppercase tracking-[0.08em] text-graphite">
        {WEEKDAYS.map((w) => <p key={w} className="py-2">{w}</p>)}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d) => {
          const list = byDay.get(d) ?? [];
          const inMonth = d.slice(0, 7) === date.slice(0, 7);
          const atts = list.filter((i) => i.kind === "att");
          const live = atts.filter((i) => !cancelledAtt(i)).length;
          const tasks = list.length - atts.length;
          return (
            <button key={d} type="button" onClick={() => onPick(d)} aria-label={`${formatDateLong(d)}: ${live} ${live === 1 ? "atención" : "atenciones"}${tasks ? `, ${tasks} ${tasks === 1 ? "tarea" : "tareas"}` : ""}${atts.length > live ? `, ${atts.length - live} cancelada(s)` : ""}`} className={`press min-h-[4.5rem] border-b border-r border-mist p-1 text-left align-top hover:bg-warm md:min-h-28 md:p-1.5 ${inMonth ? "" : "bg-warm/60 text-steel"}`}>
              <span className={`inline-grid size-7 place-items-center rounded-full text-sm font-extrabold ${d === today ? "bg-orange text-carbon" : ""}`}>{+d.slice(8)}</span>
              {/* móvil: círculos = atenciones por estado; cuadrados punteados = tareas */}
              <span className="mt-1 flex flex-wrap gap-0.5 md:hidden" aria-hidden="true">
                {list.slice(0, 6).map((i) => i.kind === "att" ? <span key={itemKey(i)} className={`size-2 rounded-full ${attentionTone[i.v!.a.status].dot}`} /> : <span key={itemKey(i)} className="size-2 rounded-[2px] border-2 border-dashed border-steel" />)}
              </span>
              <span className="mt-1 hidden flex-col gap-0.5 md:flex" aria-hidden="true">
                {list.slice(0, 3).map((i) => i.kind === "att" ? (
                  <span key={itemKey(i)} className={`flex items-center gap-1 truncate rounded px-1 text-[0.6875rem] font-bold leading-5 ${attentionTone[i.v!.a.status].chip.split(" ").filter((c) => !c.startsWith("border")).join(" ")} ${cancelledAtt(i) ? "line-through" : ""}`}>
                    <span className="shrink-0">{i.v!.time}</span><span className="truncate">{i.v!.quote ? cleanName(i.v!.quote.customer.name) : "—"}</span>
                  </span>
                ) : (
                  <span key={itemKey(i)} className="flex items-center gap-1 truncate rounded border border-dashed border-steel px-1 text-[0.6875rem] font-bold leading-5 text-graphite">
                    <CheckSquare size={10} weight="bold" className="shrink-0" /><span className="shrink-0">{dueWall(i.t!)!.time}</span><span className="truncate">{i.t!.title}</span>
                  </span>
                ))}
                {list.length > 3 && <span className="px-1 text-[0.6875rem] font-bold text-graphite">+{list.length - 3} más</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- vista semanal (cronograma por horas)
function WeekView({ date, items, today, nowMin, onSelect, onSelectTask, onPick }: { date: string; items: CalItem[]; today: string; nowMin: number; onSelect: (id: string) => void; onSelectTask: (id: string) => void; onPick: (d: string) => void }) {
  const days = weekDays(date);
  const inWeek = items.filter((i) => days.includes(i.date));
  const first = Math.min(8 * 60, ...inWeek.map((v) => Math.floor(v.startMin / 60) * 60));
  const last = Math.max(19 * 60, ...inWeek.map((v) => Math.ceil(v.endMin / 60) * 60));
  const hours = Array.from({ length: (last - first) / 60 }, (_, i) => first + i * 60);
  const height = hours.length * HOUR_PX;
  return (
    <div className="overflow-hidden rounded-xl border border-mist bg-white">
      <div className="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))] border-b border-mist bg-warm">
        <span />
        {days.map((d) => {
          const f = formatDayShort(d);
          const n = inWeek.filter((i) => i.date === d && !cancelledAtt(i)).length;
          return (
            <button key={d} type="button" onClick={() => onPick(d)} aria-label={`Ver ${formatDateLong(d)}, ${n} elementos`} className="press py-2 text-center hover:bg-mist/50">
              <span className="block text-[0.75rem] font-bold uppercase text-graphite">{f.weekday}</span>
              <span className={`mx-auto inline-grid size-8 place-items-center rounded-full font-display text-lg font-extrabold ${d === today ? "bg-orange text-carbon" : ""}`}>{f.day}</span>
              <span className="block text-[0.6875rem] font-bold text-graphite">{n ? `${n} ${n === 1 ? "elemento" : "elementos"}` : " "}</span>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))]" style={{ height }}>
        <div className="relative">
          {hours.map((h) => <span key={h} className="absolute right-1.5 -translate-y-1/2 text-[0.6875rem] font-bold text-graphite" style={{ top: ((h - first) / 60) * HOUR_PX, display: h === first ? "none" : undefined }}>{hh(h)}:00</span>)}
        </div>
        {days.map((d) => {
          const placed = layoutDay(inWeek.filter((i) => i.date === d), itemKey);
          return (
            <div key={d} className={`relative border-l border-mist ${d === today ? "bg-orange/5" : ""}`} style={{ backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${HOUR_PX - 1}px, var(--color-mist) ${HOUR_PX - 1}px, var(--color-mist) ${HOUR_PX}px)` }}>
              {placed.map(({ v, col, cols }) => (
                <div key={itemKey(v)} className="absolute p-px" style={{ top: ((v.startMin - first) / 60) * HOUR_PX, height: Math.max(28, ((v.endMin - v.startMin) / 60) * HOUR_PX), left: `${(col / cols) * 100}%`, width: `${100 / cols}%` }}>
                  <ItemView i={v} onSelect={onSelect} onSelectTask={onSelectTask} compact />
                </div>
              ))}
              {d === today && nowMin >= first && nowMin <= last && <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-orange" style={{ top: ((nowMin - first) / 60) * HOUR_PX }} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- vista diaria (agenda vertical por horas)
function DayView({ date, items, onSelect, onSelectTask }: { date: string; items: CalItem[]; onSelect: (id: string) => void; onSelectTask: (id: string) => void }) {
  const list = items.filter((i) => i.date === date);
  if (list.length === 0) return <EmptyState title="No hay nada agendado este día" text="Agenda una atención desde una cotización o crea una tarea con fecha." />;
  const hours = [...new Set(list.map((v) => Math.floor(v.startMin / 60)))].sort((a, b) => a - b);
  return (
    <ol className="flex flex-col gap-4">
      {hours.map((h) => (
        <li key={h} className="flex gap-3">
          <p className="w-12 shrink-0 pt-3 font-display text-xl font-extrabold">{String(h).padStart(2, "0")}:00</p>
          <ul className="flex min-w-0 flex-1 flex-col gap-2.5">
            {list.filter((v) => Math.floor(v.startMin / 60) === h).sort((a, b) => a.startMin - b.startMin).map((i) => <li key={itemKey(i)}><ItemView i={i} onSelect={onSelect} onSelectTask={onSelectTask} /></li>)}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/** Tira de la semana (solo celular): toca un día para verlo; el punto marca que tiene algo agendado. */
function DayStrip({ date, today, items, onPick }: { date: string; today: string; items: CalItem[]; onPick: (d: string) => void }) {
  return (
    <div role="group" aria-label="Días de la semana" className="grid grid-cols-7 gap-1 md:hidden">
      {weekDays(date).map((d) => {
        const n = items.filter((i) => i.date === d).length;
        const on = d === date;
        const w = formatDayShort(d);
        return (
          <button key={d} type="button" aria-pressed={on} aria-label={`${cap(formatDateLong(d))}${n ? `, ${n} ${n === 1 ? "elemento" : "elementos"}` : ""}`} onClick={() => onPick(d)} className={`press flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl border-2 ${on ? "border-carbon bg-carbon text-white" : "border-transparent bg-white"}`}>
            <span className={`text-[0.6875rem] font-bold uppercase ${on ? "text-white/80" : "text-graphite"}`}>{w.weekday.slice(0, 3)}</span>
            <span className={`grid size-7 place-items-center rounded-full font-display text-base font-extrabold ${d === today && !on ? "bg-orange text-carbon" : ""}`}>{w.day}</span>
            <span aria-hidden="true" className={`size-1.5 rounded-full ${n ? (on ? "bg-orange" : "bg-carbon") : "bg-transparent"}`} />
          </button>
        );
      })}
    </div>
  );
}

export default function AttentionsCalendar() {
  const data = useAdminData();
  const wide = useWide();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setTick((n) => n + 1), 60_000); // mantiene "hoy" y la línea de la hora al día
    return () => window.clearInterval(t);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => nowInZone(AGENDA_TZ), [tick]);
  const today = now.date;
  const [override, setOverride] = useState<View | null>(null);
  const [date, setDate] = useState(today);
  const [filter, setFilter] = useState<AttentionStatus | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<string | null>(null);
  const [showTasks, setShowTasks] = useState(true);

  const view: View = override === "week" && !wide ? "day" : (override ?? (wide ? "week" : "day")); // en el celular no hay semana
  const shown = useMemo(() => filterViews(data.attentionViews, filter ? [filter] : null, query), [data.attentionViews, filter, query]);
  const stats = useMemo(() => computeStats(data.attentions, today), [data.attentions, today]);
  // Elementos del calendario: atenciones (según búsqueda y estado) + tareas con fecha (se ocultan al filtrar por estado de atención).
  const items = useMemo<CalItem[]>(() => {
    const att: CalItem[] = shown.map((v) => ({ id: v.a.id, kind: "att", date: v.date, startMin: v.startMin, endMin: v.endMin, v }));
    if (!showTasks || filter || !data.tasksReady) return att;
    const tasks: CalItem[] = data.tasks.filter((t) => t.dueAt && t.status !== "cancelada" && matchesTask(t, query)).map((t) => { const w = dueWall(t)!; return { id: t.id, kind: "task", date: w.date, startMin: w.startMin, endMin: Math.min(w.startMin + 45, 1440), t }; });
    return [...att, ...tasks];
  }, [shown, showTasks, filter, query, data.tasks, data.tasksReady]);

  if (!data.ready) return <LoadingState />;
  if (!data.attentionsReady) return <ErrorState title="La agenda de atenciones aún no está activa" text="Falta ejecutar la migración 0007 en la base de datos (supabase/migrations/0007_attentions.sql). El resto del Admin funciona normal." />;

  const step = (dir: 1 | -1) => setDate(view === "month" ? addMonths(date, dir) : addDays(date, dir * (view === "week" ? 7 : 1)));
  const views: [View, string][] = wide ? [["month", "Mes"], ["week", "Semana"], ["day", "Día"]] : [["month", "Mes"], ["day", "Día"]];
  const counts = (s: AttentionStatus) => data.attentions.filter((a) => a.status === s).length;
  const none = data.attentions.length === 0 && !(data.tasksReady && data.tasks.some((t) => t.dueAt));

  return (
    <div className="flex flex-col gap-5">
      {/* ------------------------------------------------ indicadores (datos reales) */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5" role="group" aria-label="Resumen de la agenda">
        <Stat n={stats.today} label="Hoy" />
        <Stat n={stats.pendiente} label="Pendientes" short="Pend." tone="pendiente" />
        <Stat n={stats.confirmada} label="Confirmadas" short="Conf." tone="confirmada" />
        <Stat n={stats.en_proceso} label="En proceso" short="Proceso" tone="en_proceso" />
      </div>

      {/* ------------------------------------------------ navegación y vistas */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3">
        <div className="flex items-center gap-1.5">
          <button type="button" aria-label="Anterior" onClick={() => step(-1)} className="press inline-flex size-12 items-center justify-center rounded-lg border-2 border-steel bg-white"><CaretLeft size={22} weight="bold" /></button>
          <button type="button" aria-label="Siguiente" onClick={() => step(1)} className="press inline-flex size-12 items-center justify-center rounded-lg border-2 border-steel bg-white"><CaretRight size={22} weight="bold" /></button>
          <button type="button" onClick={() => setDate(today)} disabled={date === today && view === "day"} className="press min-h-12 rounded-lg border-2 border-carbon bg-white px-4 text-base font-bold disabled:opacity-40">Hoy</button>
        </div>
        <h2 aria-live="polite" className="order-last w-full min-w-0 font-display text-xl font-extrabold leading-tight md:order-none md:w-auto md:flex-1 md:text-2xl">{rangeLabel(view, date)}</h2>
        <div role="group" aria-label="Vista" className="flex rounded-lg border-2 border-steel bg-white p-0.5">
          {views.map(([v, label]) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setOverride(v)} className={`press min-h-12 rounded-md px-4 lg:min-h-11 text-base font-bold ${view === v ? "bg-carbon text-white" : "text-carbon"}`}>{label}</button>
          ))}
        </div>
      </div>

      {view === "day" && <DayStrip date={date} today={today} items={items} onPick={setDate} />}

      {/* ------------------------------------------------ búsqueda y filtro por estado */}
      <div className="flex flex-col gap-3">
        <label className="relative block">
          <span className="sr-only">Buscar por cliente, patente o vehículo</span>
          <MagnifyingGlass size={20} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-graphite" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar cliente, patente o vehículo" className="block min-h-12 w-full rounded-lg border-2 border-steel bg-white pl-11 pr-4 text-base text-carbon placeholder:text-graphite/70 focus:border-carbon" />
        </label>
        <div role="group" aria-label="Filtrar por estado" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          <button type="button" aria-pressed={filter === null} onClick={() => setFilter(null)} className={`press min-h-12 shrink-0 lg:min-h-10 rounded-full border-2 px-4 text-sm font-bold ${filter === null ? "border-carbon bg-carbon text-white" : "border-steel bg-white"}`}>Todas</button>
          {ATTENTION_STATUSES.map((s) => (
            <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(filter === s ? null : s)} className={`press inline-flex min-h-12 shrink-0 lg:min-h-10 items-center gap-1.5 rounded-full border-2 px-3.5 text-sm font-bold ${filter === s ? "border-carbon bg-carbon text-white" : "border-steel bg-white"}`}>
              <span aria-hidden="true" className={`size-2.5 rounded-full ${attentionTone[s].dot}`} /> {attentionLabel[s]} <span className="opacity-70">{counts(s)}</span>
            </button>
          ))}
          {data.tasksReady && <button type="button" aria-pressed={showTasks} onClick={() => setShowTasks(!showTasks)} className={`press inline-flex min-h-12 shrink-0 lg:min-h-10 items-center gap-1.5 rounded-full border-2 border-dashed px-3.5 text-sm font-bold ${showTasks ? "border-carbon bg-white text-carbon" : "border-steel bg-white text-graphite"}`}><CheckSquare size={16} weight="bold" aria-hidden="true" /> Tareas {showTasks ? "visibles" : "ocultas"}</button>}
        </div>
      </div>

      {none ? (
        <EmptyState title="Aún no hay atenciones agendadas" text="Abre una cotización y toca “Agendar atención” para elegir el día y la hora. Aparecerá aquí al instante.">
          <Link href="/admin/cotizaciones" className={btnOutline + " !w-auto"}><CalendarBlank size={20} aria-hidden="true" /> Ir a cotizaciones</Link>
        </EmptyState>
      ) : (
        <>
          {(filter || query) && shown.length === 0 && <EmptyState title="Ninguna atención coincide" text="Prueba con otra búsqueda o quita el filtro de estado." />}
          {view === "month" && <MonthView date={date} items={items} today={today} onPick={(d) => { setDate(d); setOverride("day"); }} />}
          {view === "week" && <WeekView date={date} items={items} today={today} nowMin={Number(now.time.slice(0, 2)) * 60 + Number(now.time.slice(3))} onSelect={setSelected} onSelectTask={setSelectedTask} onPick={(d) => { setDate(d); setOverride("day"); }} />}
          {view === "day" && <DayView date={date} items={items} onSelect={setSelected} onSelectTask={setSelectedTask} />}
          {view === "month" && <p className="text-sm text-graphite">Toca un día para ver sus atenciones.</p>}
        </>
      )}

      <AttentionDetail id={selected} onClose={() => setSelected(null)} />
      <TaskDetail id={selectedTask} onClose={() => setSelectedTask(null)} />
    </div>
  );
}
