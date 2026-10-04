"use client";

import Link from "next/link";
import { useState } from "react";
import { CaretRight, MagnifyingGlass } from "@phosphor-icons/react";
import { EmptyState, cleanName } from "./ui";
import { searchCustomers } from "@/lib/customers";
import { useAdminData } from "@/lib/data/use-admin";

export default function CustomersScreen() {
  const data = useAdminData();
  const [q, setQ] = useState("");
  if (!data.ready) return <div className="h-96 animate-pulse rounded-md bg-ivory/5 motion-reduce:animate-none" aria-busy="true" />;
  const list = searchCustomers(data.customers, q);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[2rem] font-bold leading-tight sm:text-4xl">Clientes</h1>
      <div>
        <label htmlFor="buscar" className="sr-only">Buscar nombre, teléfono o patente</label>
        <div className="relative">
          <MagnifyingGlass size={26} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gold" aria-hidden="true" />
          <input id="buscar" name="buscar" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, teléfono o patente" autoComplete="off" className="block min-h-16 w-full rounded-md border-2 border-gold/50 bg-navy-900 pl-14 pr-4 text-lg placeholder:text-silver/80 focus:border-gold" />
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState title={q ? "No encontramos a nadie con eso" : "Aún no hay clientes"} text={q ? "Prueba con otro nombre, un número de teléfono o la patente." : "Los clientes aparecen solos cuando piden una hora o una cotización."} />
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/clientes/${encodeURIComponent(c.id)}`} className="press flex min-h-24 items-center gap-4 rounded-md border border-gold/25 bg-navy-900 px-4 py-3 hover:bg-navy-800">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xl font-bold">{cleanName(c.name)}</span>
                  <span className="block text-base text-silver">{c.phone}</span>
                  <span className="block truncate text-base text-silver">{c.vehicles.length ? c.vehicles.map((v) => `${v.brand} ${v.model}`).join(", ") : "Sin autos registrados"}</span>
                </span>
                <CaretRight size={24} className="text-gold" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
