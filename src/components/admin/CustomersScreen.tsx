"use client";

import Link from "next/link";
import { useState } from "react";
import { CaretRight, MagnifyingGlass } from "@phosphor-icons/react";
import { EmptyState, LoadingState, PageHeader, cleanName, card } from "./ui";
import { searchCustomers } from "@/lib/customers";
import { useAdminData } from "@/lib/data/use-admin";

export default function CustomersScreen() {
  const data = useAdminData();
  const [q, setQ] = useState("");
  if (!data.ready) return <LoadingState />;
  const list = searchCustomers(data.customers, q);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Clientes" />
      <div>
        <label htmlFor="buscar" className="sr-only">Buscar nombre, teléfono o patente</label>
        <div className="relative">
          <MagnifyingGlass size={26} weight="bold" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-graphite" aria-hidden="true" />
          <input id="buscar" name="buscar" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, teléfono o patente" autoComplete="off" className="block min-h-16 w-full rounded-xl border-2 border-steel bg-white pl-14 pr-4 text-lg text-carbon placeholder:text-graphite/70 focus:border-carbon" />
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState title={q ? "No encontramos a nadie con eso" : "Aún no hay clientes"} text={q ? "Prueba con otro nombre, un número de teléfono o la patente." : "Los clientes aparecen solos cuando piden una hora o una cotización."} />
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/clientes/${encodeURIComponent(c.id)}`} className={`press flex min-h-24 items-center gap-4 px-4 py-3 hover:bg-warm ${card}`}>
                <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-carbon font-display text-xl font-extrabold text-white">{cleanName(c.name).charAt(0).toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xl font-extrabold">{cleanName(c.name)}</span>
                  <span className="block text-base text-graphite">{c.phone}</span>
                  <span className="block truncate text-base text-graphite">{c.vehicles.length ? c.vehicles.map((v) => `${v.brand} ${v.model}`).join(", ") : "Sin autos registrados"}</span>
                </span>
                <CaretRight size={24} weight="bold" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
