"use client";

import { useRouter, useParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Camera, MagnifyingGlass, X } from "@phosphor-icons/react";
import { useAdmin } from "./AdminProvider";
import { BackButton, EmptyState, Field, LoadingState, PageHeader, btnOutline, btnPrimary, inputCls } from "./ui";
import { services } from "@/config/services";
import { HoApiError, type ManualQuoteDraft, type Quote } from "@/lib/data/types";
import { adminApi, useAdminData } from "@/lib/data/use-admin";
import { searchCustomers, type CustomerView } from "@/lib/customers";
import { cleanManualQuote, MANUAL_SOURCES, OTHER_SERVICE, type ManualQuoteInput } from "@/lib/manual-quote";
import { customerKey } from "@/lib/phone";
import { photoErrorText, PhotoError, prepareQuotePhoto } from "@/lib/photos";
import { MAX_QUOTE_PHOTOS, type FieldErrors } from "@/lib/validation";

// Formulario para registrar (o corregir) una cotización que NO llegó por la web: WhatsApp, teléfono o en persona.
// Solo nombre y teléfono son obligatorios; todo lo demás se puede completar después desde el detalle.

type Draft = ManualQuoteInput;
const EMPTY: Draft = { serviceId: OTHER_SERVICE, name: "", phone: "", email: "", plate: "", brand: "", model: "", year: "", description: "", source: "whatsapp", assignedTo: "", note: "", amount: "" };

const fromQuote = (q: Quote): Draft => ({
  serviceId: q.serviceId,
  name: q.customer.name,
  phone: q.customer.phone,
  email: q.customer.email ?? "",
  plate: q.vehicle?.plate ?? "",
  brand: q.vehicle?.brand ?? "",
  model: q.vehicle?.model ?? "",
  year: q.vehicle?.year ? String(q.vehicle.year) : "",
  description: q.description,
  source: q.source,
  assignedTo: q.assignedTo ?? "",
  note: q.internalNote ?? "",
  amount: q.estimatedAmount !== undefined ? String(q.estimatedAmount) : "",
});

const area = `${inputCls} min-h-28 py-3 leading-snug`;

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-mist bg-white p-4 sm:p-5">
      <div>
        <h2 className="font-display text-xl font-extrabold">{title}</h2>
        {hint && <p className="mt-0.5 text-base text-graphite">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function QuoteFormBody({ initial, quote }: { initial: Draft; quote?: Quote }) {
  const router = useRouter();
  const { toast, user } = useAdmin();
  const data = useAdminData();
  const editing = !!quote;
  const [d, setD] = useState<Draft>(() => {
    if (editing) return initial;
    const me = data.team.find((m) => m.name === user);
    return { ...initial, assignedTo: me?.id ?? "" };
  });
  const [photos, setPhotos] = useState<string[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const busyRef = useRef(false);
  const requestId = useRef(crypto.randomUUID()); // el mismo id en cada reintento: guardar dos veces no duplica
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((p) => ({ ...p, [k]: v }));
    if (errors[k]) setErrors((p) => ({ ...p, [k]: "" }));
  };

  const found = useMemo(() => (q.trim().length >= 2 ? searchCustomers(data.customers, q).slice(0, 5) : []), [q, data.customers]);
  const typedKey = customerKey(d.phone);
  const sameCustomer = useMemo(() => (typedKey.length >= 8 ? data.customers.find((c) => c.id === typedKey) : undefined), [typedKey, data.customers]);

  const pick = (c: CustomerView) => {
    const v = c.vehicles[0];
    setD((p) => ({ ...p, name: c.name, phone: c.phone, email: c.email ?? "", plate: p.plate || v?.plate || "", brand: p.brand || v?.brand || "", model: p.model || v?.model || "", year: p.year || (v?.year ? String(v.year) : "") }));
    setQ("");
    setErrors({});
  };

  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    const room = MAX_QUOTE_PHOTOS - photos.length;
    if (room <= 0) return setErrors((p) => ({ ...p, photos: `Máximo ${MAX_QUOTE_PHOTOS} fotos.` }));
    const next: string[] = [];
    for (const f of Array.from(files).slice(0, room)) {
      try {
        next.push((await prepareQuotePhoto(f)).dataUrl);
      } catch (e) {
        setErrors((p) => ({ ...p, photos: e instanceof PhotoError ? photoErrorText[e.code] : photoErrorText.unreadable }));
        break;
      }
    }
    if (next.length) {
      setPhotos((p) => [...p, ...next]);
      setErrors((p) => ({ ...p, photos: "" }));
    }
  };

  const focusFirst = (fields: FieldErrors) => {
    const key = Object.keys(fields).find((k) => fields[k]);
    if (key) window.setTimeout(() => document.getElementById(`mq-${key}`)?.focus(), 0);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyRef.current) return; // un doble toque no envía dos veces
    setFormError("");
    const check = cleanManualQuote(d);
    if (!check.ok) {
      setErrors(check.fields);
      focusFirst(check.fields);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    const draft: ManualQuoteDraft = { ...d, photos: editing ? [] : photos };
    try {
      let id: string;
      if (editing) {
        await adminApi.updateQuote(quote.id, draft);
        id = quote.id;
        toast("Cambios guardados");
      } else {
        const r = await adminApi.createManualQuote(requestId.current, draft);
        id = r.id;
        toast(r.created ? "Cotización registrada. No se envió ningún mensaje al cliente." : "Esta cotización ya estaba guardada.");
      }
      await data.refresh();
      router.push(`/admin/cotizaciones/${id}`);
      return; // la pantalla se cierra: el botón queda bloqueado hasta entonces
    } catch (err) {
      if (err instanceof HoApiError && err.fields) {
        const { form, ...rest } = err.fields;
        setErrors(rest);
        focusFirst(rest);
        setFormError(form ?? err.message);
      } else setFormError(err instanceof Error ? err.message : "No se pudo guardar. Intenta de nuevo.");
    }
    busyRef.current = false;
    setBusy(false);
  };

  const err = (k: string) => errors[k] || undefined;
  const common = (k: keyof Draft) => ({ id: `mq-${k}`, "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `mq-${k}-error` : undefined });
  const isWeb = quote?.source === "web";

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      {formError && <p role="alert" className="rounded-lg border-2 border-[#b42318] bg-white p-3 text-base font-bold text-[#b42318]">{formError}</p>}

      <Section title="Cliente" hint={editing ? undefined : "Busca uno que ya conozcas o escribe los datos de uno nuevo."}>
        {!editing && (
          <div>
            <label htmlFor="mq-search" className="text-base font-bold">Buscar cliente existente <span className="font-normal text-graphite">(opcional)</span></label>
            <div className="relative">
              <MagnifyingGlass size={22} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 mt-1 -translate-y-1/2 text-graphite" />
              <input id="mq-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, teléfono o patente" autoComplete="off" enterKeyHint="search" className={`${inputCls} pl-12`} />
            </div>
            {q.trim().length >= 2 && (
              found.length === 0 ? (
                <p className="mt-2 text-base text-graphite">No hay clientes con eso. Escribe sus datos abajo y se creará uno nuevo.</p>
              ) : (
                <ul className="mt-2 flex flex-col gap-2">
                  {found.map((c) => (
                    <li key={c.id}>
                      <button type="button" onClick={() => pick(c)} className="press flex min-h-14 w-full flex-col items-start justify-center rounded-lg border-2 border-steel bg-white px-4 py-2 text-left hover:border-carbon">
                        <span className="text-lg font-bold">{c.name}</span>
                        <span className="text-base text-graphite">{c.phone}{c.vehicles[0] ? ` · ${c.vehicles[0].brand} ${c.vehicles[0].model}` : ""}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )
            )}
          </div>
        )}
        <Field id="mq-name" label="Nombre" error={err("name")}>
          <input {...common("name")} type="text" value={d.name} onChange={(e) => set("name", e.target.value)} autoComplete="off" autoCapitalize="words" enterKeyHint="next" maxLength={120} className={inputCls} />
        </Field>
        <Field id="mq-phone" label="Teléfono" hint={editing ? "Si cambias el teléfono, la cotización pasa al cliente de ese número." : "El teléfono identifica al cliente: si ya existe, no se duplica."} error={err("phone")}>
          <input {...common("phone")} type="tel" inputMode="tel" value={d.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="off" placeholder="9 1234 5678" enterKeyHint="next" maxLength={30} className={inputCls} />
        </Field>
        {!editing && sameCustomer && sameCustomer.name.trim().toLowerCase() !== d.name.trim().toLowerCase() && (
          <p role="status" className="rounded-lg bg-warm p-3 text-base">
            Ese teléfono ya es de <strong>{sameCustomer.name}</strong>. La cotización se guardará en su ficha.{" "}
            <button type="button" onClick={() => pick(sameCustomer)} className="press min-h-10 font-bold underline decoration-orange decoration-2 underline-offset-4">Usar sus datos</button>
          </p>
        )}
        <Field id="mq-email" label="Correo" optional error={err("email")}>
          <input {...common("email")} type="email" inputMode="email" value={d.email} onChange={(e) => set("email", e.target.value)} autoComplete="off" autoCapitalize="none" enterKeyHint="next" maxLength={254} className={inputCls} />
        </Field>
      </Section>

      <Section title="Auto" hint="Si todavía no lo sabes, déjalo en blanco y complétalo después.">
        <Field id="mq-plate" label="Patente" optional error={err("plate")}>
          <input {...common("plate")} type="text" value={d.plate} onChange={(e) => set("plate", e.target.value.toUpperCase())} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="BBCD12" maxLength={10} className={`${inputCls} font-bold tracking-[0.12em]`} />
        </Field>
        {sameCustomer && sameCustomer.vehicles.length > 0 && !d.plate && (
          <div className="flex flex-wrap gap-2" aria-label="Autos de este cliente">
            {sameCustomer.vehicles.map((v) => (
              <button key={v.plate} type="button" onClick={() => setD((p) => ({ ...p, plate: v.plate, brand: v.brand, model: v.model, year: v.year ? String(v.year) : p.year }))} className="press min-h-12 rounded-lg border-2 border-steel px-3 text-base font-bold hover:border-carbon">{v.brand} {v.model} · {v.plate}</button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field id="mq-brand" label="Marca" optional error={err("brand")}>
            <input {...common("brand")} type="text" value={d.brand} onChange={(e) => set("brand", e.target.value)} autoComplete="off" autoCapitalize="words" maxLength={60} className={inputCls} />
          </Field>
          <Field id="mq-model" label="Modelo" optional error={err("model")}>
            <input {...common("model")} type="text" value={d.model} onChange={(e) => set("model", e.target.value)} autoComplete="off" autoCapitalize="words" maxLength={60} className={inputCls} />
          </Field>
        </div>
        <Field id="mq-year" label="Año" optional error={err("year")}>
          <input {...common("year")} type="text" inputMode="numeric" value={d.year} onChange={(e) => set("year", e.target.value.replace(/\D/g, "").slice(0, 4))} autoComplete="off" placeholder="2018" className={inputCls} />
        </Field>
      </Section>

      <Section title="Lo que necesita">
        <Field id="mq-serviceId" label="Servicio" error={err("serviceId")}>
          <select {...common("serviceId")} value={d.serviceId} onChange={(e) => set("serviceId", e.target.value)} className={inputCls}>
            {services.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            <option value={OTHER_SERVICE}>Otro / por definir</option>
          </select>
        </Field>
        <Field id="mq-description" label="Descripción" optional hint="Lo que contó el cliente, con sus palabras." error={err("description")}>
          <textarea {...common("description")} value={d.description} onChange={(e) => set("description", e.target.value)} maxLength={1500} className={area} />
        </Field>
        {!editing && (
          <div>
            <p className="text-base font-bold">Fotos <span className="font-normal text-graphite">(opcional, hasta {MAX_QUOTE_PHOTOS})</span></p>
            {photos.length > 0 && (
              <ul className="mt-2 grid grid-cols-4 gap-2">
                {photos.map((src, i) => (
                  <li key={i} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={`Foto ${i + 1}`} width={160} height={160} className="aspect-square w-full rounded-lg object-cover" />
                    <button type="button" onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))} aria-label={`Quitar foto ${i + 1}`} className="press absolute -right-2 -top-2 grid size-9 place-items-center rounded-full bg-carbon text-white"><X size={18} weight="bold" /></button>
                  </li>
                ))}
              </ul>
            )}
            {photos.length < MAX_QUOTE_PHOTOS && (
              <label className={`${btnOutline} mt-2 cursor-pointer`}>
                <Camera size={24} aria-hidden="true" /> {photos.length ? "Agregar otra foto" : "Agregar fotos"}
                <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { void addFiles(e.target.files); e.target.value = ""; }} />
              </label>
            )}
            {err("photos") && <p role="alert" className="mt-1.5 text-base font-semibold text-[#b42318]">{err("photos")}</p>}
          </div>
        )}
      </Section>

      <Section title="Gestión interna" hint="Esto solo lo ve el equipo de H&O.">
        <div>
          <p className="text-base font-bold" id="mq-source-label">¿Cómo llegó la consulta?</p>
          {isWeb ? (
            <p className="mt-1 text-lg font-semibold">Web</p>
          ) : (
            <div role="group" aria-labelledby="mq-source-label" className="mt-2 grid grid-cols-2 gap-2">
              {MANUAL_SOURCES.map((s) => (
                <button key={s.id} type="button" aria-pressed={d.source === s.id} onClick={() => set("source", s.id)} className={`press min-h-14 rounded-lg border-2 text-lg font-extrabold ${d.source === s.id ? "border-carbon bg-carbon text-white" : "border-steel bg-white text-carbon"}`}>{s.label}</button>
              ))}
            </div>
          )}
        </div>
        <Field id="mq-assignedTo" label="Responsable" optional error={err("assignedTo")}>
          <select {...common("assignedTo")} value={d.assignedTo} onChange={(e) => set("assignedTo", e.target.value)} className={inputCls}>
            <option value="">Sin responsable</option>
            {data.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Field>
        <Field id="mq-amount" label="Monto estimado" optional hint="En pesos chilenos, solo números." error={err("amount")}>
          <div className="relative">
            <span aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 mt-1 -translate-y-1/2 text-lg font-bold text-graphite">$</span>
            <input {...common("amount")} type="text" inputMode="numeric" value={d.amount} onChange={(e) => set("amount", e.target.value.replace(/[^\d.]/g, "").slice(0, 13))} autoComplete="off" placeholder="120000" className={`${inputCls} pl-9`} />
          </div>
        </Field>
        <Field id="mq-note" label="Notas internas" optional error={err("note")}>
          <textarea {...common("note")} value={d.note} onChange={(e) => set("note", e.target.value)} maxLength={2000} className={area} />
        </Field>
      </Section>

      <div className="flex flex-col gap-3 pb-2">
        <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Guardando…" : editing ? "Guardar cambios" : "Guardar cotización"}</button>
        {!editing && <p className="text-center text-base text-graphite">Guardar no le envía ningún mensaje al cliente.</p>}
      </div>
    </form>
  );
}

/** /admin/cotizaciones/nueva */
export function NewQuoteScreen() {
  const router = useRouter();
  const data = useAdminData();
  if (!data.ready) return <LoadingState />;
  return (
    <div className="flex flex-col gap-6">
      <BackButton onClick={() => (window.history.length > 1 ? router.back() : router.push("/admin/cotizaciones"))} />
      <PageHeader title="Agregar cotización" sub="Para consultas que llegaron por WhatsApp, teléfono o en persona." />
      <QuoteFormBody initial={EMPTY} />
    </div>
  );
}

/** /admin/cotizaciones/[id]/editar */
export function EditQuoteScreen() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const data = useAdminData();
  if (!data.ready) return <LoadingState />;
  const q = data.quotes.find((x) => x.id === id);
  if (!q) return <div className="flex flex-col gap-4"><BackButton href="/admin/cotizaciones" /><EmptyState title="No encontramos esta cotización" /></div>;
  return (
    <div className="flex flex-col gap-6">
      <BackButton onClick={() => (window.history.length > 1 ? router.back() : router.push(`/admin/cotizaciones/${id}`))} />
      <PageHeader title="Completar o corregir" sub={`Cotización ${q.code}`} />
      <QuoteFormBody key={q.id} initial={fromQuote(q)} quote={q} />
    </div>
  );
}
