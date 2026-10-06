"use client";

import { useState } from "react";
import { PaperPlaneTilt } from "@phosphor-icons/react";
import { contacts, whatsappUrl } from "@/config/business";

const serviceOptions = ["Mantención", "Revisión técnica", "Reparación", "Carrocería y pintura", "Consignación", "Lavado", "Otro"];

type Key = "nombre" | "telefono" | "vehiculo" | "servicio" | "contacto";
type Errors = Partial<Record<Key, string>>;

const field =
  "mt-2 block min-h-14 w-full rounded-[10px] border border-white/25 bg-white/5 px-4 text-[17px] text-white placeholder:text-steel focus:border-orange aria-[invalid=true]:border-[#ff9b8f] [&>option]:text-carbon";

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
    <form onSubmit={onSubmit} noValidate className="rounded-[16px] border border-white/15 bg-white/[0.04] p-6 sm:p-8">
      <h3 className="text-2xl font-extrabold">Solicita tu servicio</h3>
      <p className="mt-1 text-base text-steel">Te responderemos por WhatsApp.</p>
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
        <label htmlFor="f-mensaje" className="text-base font-semibold">Mensaje <span className="font-normal text-steel">(opcional)</span></label>
        <textarea id="f-mensaje" name="mensaje" rows={4} className={`${field} py-3`} />
      </div>
      <fieldset className="mt-5" aria-describedby={errors.contacto ? "e-contacto" : undefined}>
        <legend className="text-base font-semibold">¿A quién le enviamos tu solicitud?</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {contacts.map((c) => (
            <label key={c.id} className="relative block cursor-pointer">
              <input id={`f-contacto-${c.id}`} type="radio" name="contacto" value={c.id} className="peer sr-only" />
              <span className="flex min-h-14 items-center justify-center rounded-[10px] border border-white/25 bg-white/5 px-4 text-lg font-semibold transition-[background-color,border-color,color,transform] duration-200 ease-ho active:scale-[0.98] peer-checked:border-orange peer-checked:bg-orange peer-checked:text-carbon peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white">
                {c.name}
              </span>
            </label>
          ))}
        </div>
        {err("contacto")}
      </fieldset>
      <button
        type="submit"
        className="mt-6 inline-flex min-h-16 w-full items-center justify-center gap-3 rounded-[6px] bg-orange px-5 text-[0.95rem] font-bold uppercase tracking-[0.1em] text-carbon transition-[background-color,transform] duration-200 ease-ho hover:bg-[#ff6236] active:scale-[0.97] sm:text-base"
      >
        <PaperPlaneTilt size={22} weight="bold" className="shrink-0" aria-hidden="true" /> Enviar solicitud por WhatsApp
      </button>
    </form>
  );
}
