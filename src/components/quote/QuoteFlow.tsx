"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Camera, CaretRight, PaperPlaneTilt, Plus, X } from "@phosphor-icons/react";
import ServiceIcon from "../ServiceIcon";
import ContactChooser from "../ContactChooser";
import { Field, Progress, StickyActions, ghostBtn, inputClass, primaryBtn } from "../booking/ui";
import { quotableServices, serviceById, type ServiceId } from "@/config/services";
import { getPublicApi, HoApiError } from "@/lib/data";
import { photoErrorText, PhotoError, prepareQuotePhoto } from "@/lib/photos";
import { isValidPhone, isValidPlate, MAX_QUOTE_DESCRIPTION, MAX_QUOTE_PHOTOS, validateQuoteRequest } from "@/lib/validation";

type Photo = { id: string; dataUrl: string };
type Draft = { serviceId?: ServiceId; description: string; brand: string; model: string; plate: string; name: string; phone: string };
const empty: Draft = { description: "", brand: "", model: "", plate: "", name: "", phone: "" };
type Step = 1 | 2 | 3 | 4 | "done";

// Orden pensado para el cliente: carrocería primero (es lo que más se cotiza con fotos).
const order: Record<string, number> = { "carroceria-pintura": 0, reparaciones: 1, consignacion: 2 };
const example: Record<string, string> = {
  "carroceria-pintura": "Ej: Me chocaron atrás y quedó abollado el parachoques.",
  reparaciones: "Ej: Suena algo adelante cuando freno.",
  consignacion: "Ej: Quiero vender mi auto y no sé por dónde partir.",
};
const titleFor = (id?: ServiceId) => (id === "consignacion" ? "Muéstranos tu auto" : "Muéstranos qué le pasó");

export default function QuoteFlow() {
  const api = useMemo(() => getPublicApi(), []);
  const [step, setStep] = useState<Step>(1);
  const [d, setD] = useState<Draft>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [pending, setPending] = useState(0);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const service = d.serviceId ? serviceById(d.serviceId) : undefined;
  const services = useMemo(() => [...quotableServices].sort((a, b) => (order[a.id] ?? 9) - (order[b.id] ?? 9)), []);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((p) => ({ ...p, [k]: v }));
    if (errors[k as string]) setErrors((p) => ({ ...p, [k as string]: "" }));
  };

  // ------------------------------------------------------------- historial: el botón "atrás" del teléfono vuelve al paso anterior
  useEffect(() => {
    window.history.replaceState({ ...(window.history.state ?? {}), hoStep: 1 }, "");
    const onPop = (e: PopStateEvent) => {
      const s = e.state?.hoStep;
      setStep(s === 2 || s === 3 || s === 4 ? s : 1);
      setFormError(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const forward = useCallback((s: 2 | 3 | 4) => {
    window.history.pushState({ hoStep: s }, "");
    setStep(s);
    setFormError(null);
  }, []);
  const back = () => window.history.back();

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [step]);

  // ------------------------------------------------------------- fotos
  async function addFiles(files: FileList | null) {
    if (!files || !files.length) return;
    const list = Array.from(files);
    const room = MAX_QUOTE_PHOTOS - photos.length - pending;
    if (room <= 0) {
      setPhotoMsg("Ya tienes 4 fotos. Quita una para agregar otra.");
      return;
    }
    const take = list.slice(0, room);
    const notes: string[] = [];
    if (list.length > take.length) notes.push(`Solo caben 4 fotos. Agregamos ${take.length === 1 ? "la primera" : `las primeras ${take.length}`}.`);
    setPhotoMsg(null);
    setPending((p) => p + take.length);
    for (const f of take) {
      try {
        const ph = await prepareQuotePhoto(f);
        setPhotos((p) => (p.length >= MAX_QUOTE_PHOTOS ? p : [...p, { id: crypto.randomUUID(), dataUrl: ph.dataUrl }]));
      } catch (e) {
        notes.push(e instanceof PhotoError ? photoErrorText[e.code] : photoErrorText.unreadable);
      } finally {
        setPending((p) => p - 1);
      }
    }
    setPhotoMsg(notes.length ? notes[0] : null);
  }

  function removePhoto(id: string, n: number) {
    setPhotos((p) => p.filter((x) => x.id !== id));
    setPhotoMsg(`Quitaste la foto ${n}.`);
  }

  // ------------------------------------------------------------- pasos
  function nextFromDescription(e: React.FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (d.description.trim().length < 5) er.description = "Cuéntanos con unas palabras qué necesitas.";
    if (d.brand.trim().length < 2) er.brand = "Escribe la marca del auto.";
    if (d.model.trim().length < 1) er.model = "Escribe el modelo del auto.";
    if (d.plate && !isValidPlate(d.plate)) er.plate = "Revisa la patente o déjala en blanco.";
    setErrors(er);
    const first = Object.keys(er)[0];
    if (first) return document.getElementById(`q-${first}`)?.focus();
    forward(4);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!api || !d.serviceId) return;
    const er: Record<string, string> = {};
    if (d.name.trim().length < 2) er.name = "Escribe tu nombre.";
    if (!isValidPhone(d.phone)) er.phone = "Escribe un teléfono válido. Ejemplo: +56 9 1234 5678.";
    setErrors(er);
    const first = Object.keys(er)[0];
    if (first) return document.getElementById(`q-${first}`)?.focus();

    const req = {
      serviceId: d.serviceId,
      customer: { name: d.name.trim(), phone: d.phone.trim() },
      vehicle: { brand: d.brand.trim(), model: d.model.trim(), plate: d.plate.trim() || undefined },
      description: d.description.trim(),
      photos: photos.map((p) => p.dataUrl),
    };
    if (Object.keys(validateQuoteRequest(req)).length) {
      setFormError("Revisa los datos e inténtalo de nuevo.");
      return;
    }
    setSending(true);
    setFormError(null);
    try {
      const res = await api.requestQuote(req);
      setCode(res.code);
      window.history.replaceState({ ...(window.history.state ?? {}), hoStep: "done" }, "");
      setStep("done");
    } catch (err) {
      setFormError(
        err instanceof HoApiError && err.code === "unavailable"
          ? "No hay espacio para guardar esta prueba en el navegador. Prueba con menos fotos."
          : "No pudimos enviar tu cotización. Inténtalo otra vez o llámanos.",
      );
    } finally {
      setSending(false);
    }
  }

  const heading = (t: string) => (
    <h1 ref={headingRef} tabIndex={-1} className="rise mt-5 font-display text-[2rem] font-bold leading-[1.1] tracking-tight outline-none sm:text-4xl">{t}</h1>
  );

  // ------------------------------------------------------------- éxito
  if (step === "done" && code) {
    return (
      <div className="text-center sm:text-left">
        <svg viewBox="0 0 80 80" className="mx-auto size-20 text-gold sm:mx-0" aria-hidden="true">
          <circle cx="40" cy="40" r="36" fill="none" stroke="currentColor" strokeWidth="2" className="draw-ring" />
          <path d="M24 41l11 11 21-23" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="draw-check" />
        </svg>
        <h1 ref={headingRef} tabIndex={-1} className="rise mt-6 font-display text-[2rem] font-bold leading-[1.1] outline-none sm:text-4xl" style={{ "--i": 3 } as React.CSSProperties}>Cotización recibida</h1>
        <p className="rise mt-3 text-xl" style={{ "--i": 4 } as React.CSSProperties}>H&amp;O revisará la información y se pondrá en contacto contigo.</p>
        <div className="rise mt-8 rounded-md border border-gold/30 bg-navy-900 p-5 text-left" style={{ "--i": 5 } as React.CSSProperties}>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-silver">Tu referencia</p>
          <p className="mt-1 font-display text-3xl font-bold tracking-wider text-gold-light">{code}</p>
          <dl className="mt-5 grid gap-3 text-lg">
            <div><dt className="text-sm text-silver">Qué cotizaste</dt><dd className="font-semibold">{service?.title}</dd></div>
            <div><dt className="text-sm text-silver">Auto</dt><dd className="font-semibold">{d.brand} {d.model}</dd></div>
            <div><dt className="text-sm text-silver">Fotos enviadas</dt><dd className="font-semibold">{photos.length === 0 ? "Sin fotos" : photos.length === 1 ? "1 foto" : `${photos.length} fotos`}</dd></div>
          </dl>
          {photos.length > 0 && (
            <ul className="mt-4 grid grid-cols-4 gap-2">
              {photos.map((p, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <li key={p.id}><img src={p.dataUrl} alt={`Foto ${i + 1} enviada`} className="aspect-square w-full rounded object-cover" /></li>
              ))}
            </ul>
          )}
        </div>
        <div className="rise mt-8 flex flex-col gap-3" style={{ "--i": 6 } as React.CSSProperties}>
          <Link href="/" className={primaryBtn}>Volver al inicio</Link>
          <div className="grid grid-cols-2 gap-3">
            <ContactChooser kind="call" className="press inline-flex min-h-14 items-center justify-center rounded-md border-2 border-gold/80 px-4 text-base font-bold hover:bg-gold hover:text-navy-950">Llamar</ContactChooser>
            <ContactChooser kind="whatsapp" className="press inline-flex min-h-14 items-center justify-center rounded-md border-2 border-gold/80 px-4 text-base font-bold hover:bg-gold hover:text-navy-950">WhatsApp</ContactChooser>
          </div>
        </div>
      </div>
    );
  }

  const n = step === "done" ? 4 : step;
  const titles = ["¿Qué necesitas cotizar?", titleFor(d.serviceId), "Cuéntanos", "Tus datos"];

  return (
    <div>
      <Progress step={n} total={4} />
      {heading(titles[n - 1])}

      {/* ------------------------------------------------------------ 1. servicio */}
      {step === 1 && (
        <div>
          <p className="mt-3 text-lg text-silver">Toca una opción. Después puedes mandarnos fotos.</p>
          <ul className="mt-6 flex flex-col gap-3">
            {services.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => { set("serviceId", s.id); forward(2); }} className="press group flex min-h-24 w-full items-center gap-5 rounded-md border border-gold/30 bg-navy-900 px-5 py-4 text-left hover:border-gold hover:bg-navy-800">
                  <span className="text-gold transition-colors group-hover:text-gold-light"><ServiceIcon name={s.icon} size={60} iconSize={28} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-xl font-bold uppercase tracking-wide">{s.title}</span>
                    <span className="mt-0.5 block text-base text-silver">{s.text}</span>
                  </span>
                  <CaretRight size={26} className="shrink-0 text-gold transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-8 text-base text-silver">¿Prefieres pedir una hora? <Link href="/agendar" className="font-semibold text-gold-light underline underline-offset-4">Agenda tu servicio</Link></p>
        </div>
      )}

      {/* ------------------------------------------------------------ 2. fotos */}
      {step === 2 && (
        <div>
          <p className="mt-3 text-lg text-silver">Sácale unas fotos y mándanoslas. Con fotos podemos orientarte mejor.</p>

          <div className="mt-6 flex items-end justify-between gap-3">
            <p className="font-display text-xl font-bold" aria-live="polite">{photos.length} de {MAX_QUOTE_PHOTOS} fotos</p>
            {pending > 0 && <p className="text-base text-silver">Preparando foto…</p>}
          </div>

          <ul className="mt-3 grid grid-cols-2 gap-3">
            {photos.map((p, i) => (
              <li key={p.id} className={`relative ${i === 0 ? "col-span-2 sm:col-span-1" : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.dataUrl} alt={`Foto ${i + 1}`} className="aspect-[4/3] w-full rounded-md border border-gold/30 bg-navy-900 object-contain" />
                <button type="button" onClick={() => removePhoto(p.id, i + 1)} aria-label={`Quitar foto ${i + 1}`} className="press absolute right-2 top-2 inline-flex size-12 items-center justify-center rounded-full bg-navy-950/90 text-ivory ring-1 ring-gold/60 hover:bg-gold hover:text-navy-950">
                  <X size={24} weight="bold" aria-hidden="true" />
                </button>
              </li>
            ))}
            {Array.from({ length: pending }, (_, i) => (
              <li key={`p${i}`} className="grid aspect-[4/3] animate-pulse place-items-center rounded-md border border-gold/20 bg-ivory/5 motion-reduce:animate-none" aria-hidden="true"><Camera size={32} className="text-gold/60" /></li>
            ))}
            {photos.length + pending < MAX_QUOTE_PHOTOS && (
              <li className={photos.length + pending === 0 ? "col-span-2" : ""}>
                <label className={`press group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-gold/60 bg-navy-900 text-center hover:border-gold hover:bg-navy-800 has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold-light ${photos.length + pending === 0 ? "min-h-56 px-4" : "aspect-[4/3] px-2"}`}>
                  <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { void addFiles(e.target.files); e.target.value = ""; }} />
                  {photos.length + pending === 0 ? <Camera size={56} weight="light" className="text-gold" aria-hidden="true" /> : <Plus size={36} weight="bold" className="text-gold" aria-hidden="true" />}
                  <span className={`font-display font-bold uppercase tracking-wide ${photos.length + pending === 0 ? "text-xl" : "text-base"}`}>{photos.length + pending === 0 ? "Agregar fotos" : "Agregar otra"}</span>
                  {photos.length + pending === 0 && <span className="px-2 text-base text-silver">Toca para sacar una foto o elegirla de tu galería</span>}
                </label>
              </li>
            )}
          </ul>

          <p role="status" className="mt-3 min-h-6 text-base font-semibold text-gold-light">{photoMsg}</p>
          {photos.length >= MAX_QUOTE_PHOTOS && <p className="text-base text-silver">Ya tienes las 4 fotos. Para cambiar una, quítala y agrega otra.</p>}

          <StickyActions>
            <button type="button" disabled={pending > 0} onClick={() => forward(3)} className={primaryBtn}>
              {photos.length === 0 ? "Continuar sin fotos" : "Continuar"} <ArrowRight size={22} weight="bold" aria-hidden="true" />
            </button>
            <button type="button" onClick={back} className={`${ghostBtn} mt-2 w-full`}><ArrowLeft size={20} aria-hidden="true" /> Cambiar lo que cotizo</button>
          </StickyActions>
        </div>
      )}

      {/* ------------------------------------------------------------ 3. necesidad y auto */}
      {step === 3 && (
        <form onSubmit={nextFromDescription} noValidate>
          <p className="mt-3 text-lg text-silver">Estás cotizando: <strong className="text-ivory">{service?.title}</strong></p>
          <div className="mt-6 grid gap-5">
            <Field id="q-description" label="¿Qué necesitas?" hint="Cuéntalo con tus palabras, como se lo contarías a un amigo." error={errors.description}>
              <textarea id="q-description" rows={5} maxLength={MAX_QUOTE_DESCRIPTION} value={d.description} onChange={(e) => set("description", e.target.value)} placeholder={example[d.serviceId ?? ""] ?? ""} aria-invalid={!!errors.description} aria-describedby={`q-description-hint${errors.description ? " q-description-error" : ""}`} className={`${inputClass} py-3`} />
              {d.description.length > MAX_QUOTE_DESCRIPTION - 300 && <p className="mt-1 text-right text-base text-silver">{d.description.length} de {MAX_QUOTE_DESCRIPTION}</p>}
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="q-brand" label="Marca" error={errors.brand}>
                <input id="q-brand" value={d.brand} onChange={(e) => set("brand", e.target.value)} autoComplete="off" placeholder="Ej: Chevrolet" aria-invalid={!!errors.brand} className={inputClass} />
              </Field>
              <Field id="q-model" label="Modelo" error={errors.model}>
                <input id="q-model" value={d.model} onChange={(e) => set("model", e.target.value)} autoComplete="off" placeholder="Ej: Aveo" aria-invalid={!!errors.model} className={inputClass} />
              </Field>
            </div>
            <Field id="q-plate" label="Patente" optional hint="Si la tienes a mano." error={errors.plate}>
              <input id="q-plate" value={d.plate} onChange={(e) => set("plate", e.target.value.toUpperCase())} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={8} placeholder="Ej: BBCD12" aria-invalid={!!errors.plate} aria-describedby={`q-plate-hint${errors.plate ? " q-plate-error" : ""}`} className={`${inputClass} font-bold tracking-widest`} />
            </Field>
          </div>
          <StickyActions>
            <button type="submit" className={primaryBtn}>Continuar <ArrowRight size={22} weight="bold" aria-hidden="true" /></button>
            <button type="button" onClick={back} className={`${ghostBtn} mt-2 w-full`}><ArrowLeft size={20} aria-hidden="true" /> Volver a las fotos</button>
          </StickyActions>
        </form>
      )}

      {/* ------------------------------------------------------------ 4. datos */}
      {step === 4 && (
        <form onSubmit={submit} noValidate>
          <div className="mt-6 rounded-md border border-gold/30 bg-navy-900 p-5">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-silver">Tu cotización</p>
            <p className="mt-2 text-lg font-bold">{service?.title} · {d.brand} {d.model}</p>
            <p className="mt-1 line-clamp-3 text-base text-silver">{d.description}</p>
            {photos.length > 0 && (
              <ul className="mt-3 grid grid-cols-4 gap-2">
                {photos.map((p, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <li key={p.id}><img src={p.dataUrl} alt={`Foto ${i + 1}`} className="aspect-square w-full rounded object-cover" /></li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-base text-silver">{photos.length === 0 ? "Sin fotos" : `${photos.length} de ${MAX_QUOTE_PHOTOS} fotos`}</p>
          </div>
          <div className="mt-6 grid gap-5">
            <Field id="q-name" label="Tu nombre" error={errors.name}>
              <input id="q-name" value={d.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" aria-invalid={!!errors.name} className={inputClass} />
            </Field>
            <Field id="q-phone" label="Tu teléfono" hint="Para contactarte." error={errors.phone}>
              <input id="q-phone" type="tel" inputMode="tel" autoComplete="tel" value={d.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+56 9 1234 5678" aria-invalid={!!errors.phone} aria-describedby={`q-phone-hint${errors.phone ? " q-phone-error" : ""}`} className={inputClass} />
            </Field>
          </div>
          {formError && <p role="alert" className="mt-5 rounded-md border border-[#ff9b8f]/60 bg-[#ff9b8f]/10 p-4 text-base font-semibold text-[#ffb3a8]">{formError}</p>}
          <p className="mt-5 text-base text-silver">H&amp;O revisará la información y se pondrá en contacto contigo. Usaremos tus datos solo para gestionar tu cotización.</p>
          <StickyActions>
            <button type="submit" disabled={sending} className={primaryBtn}><PaperPlaneTilt size={22} weight="bold" aria-hidden="true" /> {sending ? "Enviando…" : "Enviar cotización"}</button>
            <button type="button" onClick={back} className={`${ghostBtn} mt-2 w-full`}><ArrowLeft size={20} aria-hidden="true" /> Volver</button>
          </StickyActions>
        </form>
      )}
    </div>
  );
}
