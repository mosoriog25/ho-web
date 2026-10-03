"use client";

import { useState } from "react";
import { PaperPlaneTilt } from "@phosphor-icons/react";
import { contacts, whatsappUrl } from "@/config/business";

const serviceOptions = ["Mantención", "Revisión técnica", "Reparación", "Carrocería y pintura", "Consignación", "Lavado", "Otro"];

type Key = "nombre" | "telefono" | "vehiculo" | "servicio" | "contacto";
type Errors = Partial<Record<Key, string>>;

const field =
  "mt-2 block min-h-14 w-full rounded-md border border-gold/40 bg-navy-950 px-4 text-lg text-ivory placeholder:text-silver/80 focus:border-gold aria-[invalid=true]:border-[#ff9b8f]";

export default function ServiceForm() {
  const [errors, setErrors] = useState<Errors>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const v = (k: string) => String(d.get(k) ?? "").trim();
    const nombre = v("nombre"), telefono = v("telefono"), vehiculo = v("vehiculo"), servicio = v("servicio"), mensaje = v("mensaje"), contactoId = v("contacto");
    const contacto = contacts.find((c) => c.id === contactoId);

    const next: Errors = {};
    if (nombre.length < 2) next.nombre = "Escribe tu nombre.";
    if (telefono.replace(/\D/g, "").length < 8) next.telefono = "Escribe un teléfono válido.";
    if (vehiculo.length < 2) next.vehiculo = "Indica la marca y el modelo de tu auto.";
    if (!servicio) next.servicio = "Elige un servicio.";
    if (!contacto) next.contacto = "Elige a quién enviar tu solicitud.";
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first || !contacto) {
      document.getElementById(first === "contacto" ? `f-contacto-${contacts[0].id}` : `f-${first}`)?.focus();
      return;
    }

    const text =
      `Hola H&O, quisiera agendar un servicio.\n\n` +
      `Nombre: ${nombre}\nTeléfono: ${telefono}\nVehículo: ${vehiculo}\nServicio: ${servicio}` +
      (mensaje ? `\n\nMensaje:\n${mensaje}` : "");
    window.open(whatsappUrl(contacto, text), "_blank", "noopener,noreferrer");
  }

  const err = (k: Key) =>
    errors[k] ? (
      <p id={`e-${k}`} role="alert" className="mt-1.5 text-base font-semibold text-[#ffb3a8]">{errors[k]}</p>
    ) : null;
  const aria = (k: Key) => ({ "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `e-${k}` : undefined });

  return (
    <form onSubmit={onSubmit} noValidate className="rounded-md border border-gold/30 bg-navy-900 p-6 sm:p-8">
      <h3 className="font-display text-2xl font-bold">Solicita tu servicio</h3>
      <p className="mt-1 text-base text-silver">Te responderemos por WhatsApp.</p>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="f-nombre" className="text-base font-semibold">Nombre</label>
          <input id="f-nombre" name="nombre" autoComplete="name" className={field} {...aria("nombre")} />
          {err("nombre")}
        </div>
        <div>
          <label htmlFor="f-telefono" className="text-base font-semibold">Teléfono</label>
          <input id="f-telefono" name="telefono" type="tel" inputMode="tel" autoComplete="tel" placeholder="+56 9 1234 5678" className={field} {...aria("telefono")} />
          {err("telefono")}
        </div>
        <div>
          <label htmlFor="f-vehiculo" className="text-base font-semibold">Marca y modelo del auto</label>
          <input id="f-vehiculo" name="vehiculo" placeholder="Ej: Suzuki Grand Vitara" className={field} {...aria("vehiculo")} />
          {err("vehiculo")}
        </div>
        <div>
          <label htmlFor="f-servicio" className="text-base font-semibold">Servicio requerido</label>
          <select id="f-servicio" name="servicio" defaultValue="" className={field} {...aria("servicio")}>
            <option value="" disabled>Selecciona un servicio</option>
            {serviceOptions.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
          {err("servicio")}
        </div>
      </div>
      <div className="mt-5">
        <label htmlFor="f-mensaje" className="text-base font-semibold">Mensaje <span className="font-normal text-silver">(opcional)</span></label>
        <textarea id="f-mensaje" name="mensaje" rows={4} className={`${field} py-3`} />
      </div>
      <fieldset className="mt-5" aria-describedby={errors.contacto ? "e-contacto" : undefined}>
        <legend className="text-base font-semibold">¿A quién le enviamos tu solicitud?</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {contacts.map((c) => (
            <label key={c.id} className="relative block cursor-pointer">
              <input id={`f-contacto-${c.id}`} type="radio" name="contacto" value={c.id} className="peer sr-only" />
              <span className="press flex min-h-14 items-center justify-center rounded-md border border-gold/40 bg-navy-950 px-4 text-lg font-semibold peer-checked:border-gold peer-checked:bg-gold peer-checked:text-navy-950 peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold-light">
                {c.name}
              </span>
            </label>
          ))}
        </div>
        {err("contacto")}
      </fieldset>
      <button
        type="submit"
        className="press mt-6 inline-flex min-h-16 w-full items-center justify-center gap-3 rounded-md bg-gold px-5 text-[0.95rem] font-bold uppercase tracking-wide text-navy-950 hover:bg-gold-light sm:text-base"
      >
        <PaperPlaneTilt size={22} weight="bold" className="shrink-0" aria-hidden="true" /> Enviar solicitud por WhatsApp
      </button>
    </form>
  );
}
