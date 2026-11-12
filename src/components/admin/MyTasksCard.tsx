"use client";

import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react";
import { formatDue, isTaskOverdue } from "./task-ui";
import { SectionTitle } from "./ui";
import { useMe } from "./useMe";
import { useAdminData } from "@/lib/data/use-admin";
import { isOpen, mine, sortTasks } from "@/lib/tasks";

/** "Mis tareas" en Hoy: las 3 más urgentes y acceso a /admin/tareas. No se muestra si Tareas no está activo. */
export default function MyTasksCard() {
  const data = useAdminData();
  const me = useMe();
  if (!data.ready || !data.tasksReady) return null;
  const open = sortTasks(mine(data.tasks, me).filter(isOpen));
  return (
    <section aria-labelledby="mis-tareas" className="admin-in flex flex-col gap-3">
      <SectionTitle id="mis-tareas" count={open.length} right={<Link href="/admin/tareas" className="press inline-flex min-h-12 items-center gap-1.5 text-base font-bold underline decoration-orange decoration-2 underline-offset-4">Ver tareas <ArrowRight size={18} weight="bold" aria-hidden="true" /></Link>}>Mis tareas</SectionTitle>
      {open.length === 0 ? (
        <p className="rounded-xl border-2 border-dashed border-steel/60 bg-white/60 px-5 py-5 text-base text-graphite">No tienes tareas abiertas.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {open.slice(0, 3).map((t) => (
            <li key={t.id}>
              <Link href={`/admin/tareas#${t.id}`} className={`press block rounded-xl border-2 border-dashed bg-white px-4 py-3 hover:bg-warm ${isTaskOverdue(t) ? "border-[#c8372d]" : "border-steel/50"}`}>
                <span className="block truncate text-lg font-extrabold leading-tight">{t.title}</span>
                <span className={`block text-base ${isTaskOverdue(t) ? "font-bold text-[#a3261d]" : "text-graphite"}`}>{isTaskOverdue(t) ? "Vencida · " : ""}{formatDue(t.dueAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
