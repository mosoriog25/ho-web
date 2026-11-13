"use client";

import { useState } from "react";
import AgendaScreen from "./AgendaScreen";
import AttentionsCalendar from "./AttentionsCalendar";
import { PageHeader } from "./ui";

type Tab = "atenciones" | "horas";

/** Agenda del Admin: "Atenciones" (calendario de cotizaciones agendadas) y "Horas de reserva" (la agenda por bloques de siempre, sin cambios). */
export default function AgendaTabs() {
  const [tab, setTab] = useState<Tab>("atenciones");
  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      {tab === "atenciones" && <PageHeader title="Agenda" />}
      <div role="tablist" aria-label="Tipo de agenda" className="admin-chips">
        {([["atenciones", "Atenciones"], ["horas", "Horas de reserva"]] as const).map(([t, label]) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="admin-chip">{label}</button>
        ))}
      </div>
      {tab === "atenciones" ? <AttentionsCalendar /> : <div className="mx-auto w-full max-w-2xl"><AgendaScreen /></div>}
    </div>
  );
}
