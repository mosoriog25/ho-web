"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CaretLeft, CaretRight, CheckCircle, PaperPlaneTilt } from "@phosphor-icons/react";
import ServiceIcon from "../ServiceIcon";
import ContactChooser from "../ContactChooser";
import { Field, Progress, StickyActions, ghostBtn, inputClass, primaryBtn } from "./ui";
import { bookableServices, serviceById, type ServiceId } from "@/config/services";
import { formatDateLong, formatDayShort } from "@/lib/chile-time";
import { hoMode } from "@/config/booking";
import { getPublicApi, HoApiError, type Availability } from "@/lib/data";
import { useStepHistory } from "@/lib/step-history";
import { formatPlate, isValidEmail, isValidPhone, isValidPlate, validateAppointmentRequest } from "@/lib/validation";

type Draft = {
  serviceId?: ServiceId;
  brand: string;
  model: string;
  year: string;
  plate: string;
  date?: string;
  time?: string;
  name: string;
  phone: string;
  email: string;
  comment: string;
  website: string; // honeypot (live): campo oculto que solo llenan los bots
};

const empty: Draft = { brand: "", model: "", year: "", plate: "", name: "", phone: "", email: "", comment: "", website: "" };
const TITLES = ["¿Qué necesitas?", "Cuéntanos de tu auto", "Elige día y hora", "Tus datos"];
const DAYS_PER_PAGE = 6;

export default function BookingFlow() {
  // /agendar?servicio=mantencion entra directo al paso del auto, con el servicio ya elegido.
  const sp = useSearchParams();
  const preset = useMemo(() => {
    const s = serviceById(sp.get("servicio") ?? "");
    return s?.bookable ? s : undefined;
  }, [sp]);
  const { step, push, back, finish } = useStepHistory(preset ? 2 : 1);
  const [d, setD] = useState<Draft>(() => (preset ? { ...empty, serviceId: preset.id } : empty));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [sending, setSending] = useState(false);
  const [fe, setFe] = useState<{ step: number | string; msg: string } | null>(null);
  const formError = fe && fe.step === step ? fe.msg : null; // el aviso solo se ve en el paso donde ocurrió
  const setFormError = (msg: string | null, atStep: number | string = step) => setFe(msg ? { step: atStep, msg } : null);
  const [code, setCode] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const api = useMemo(() => getPublicApi(), []);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((p) => ({ ...p, [k]: v }));
    if (errors[k as string]) setErrors((p) => ({ ...p, [k as string]: "" }));
  };

  // Foco en el título de cada paso: lectores de pantalla y teclado saben dónde están.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [step]);

  const loadAvailability = useCallback(() => {
    if (!api) return;
    api.getAvailability().then(setAvailability, () => setLoadError(true));
    api.getAvailabilityNotice?.().then(setNotice, () => setNotice(null));
  }, [api]);

  useEffect(() => {
    if (step === 3) loadAvailability();
  }, [step, loadAvailability]);

  const days = useMemo(() => (availability ? Object.keys(availability).sort() : []), [availability]);
  // Se preselecciona el primer día para mostrar horas de inmediato (derivado, sin efecto).
  const activeDate = d.date && days.includes(d.date) ? d.date : days[0];

  const service = d.serviceId ? serviceById(d.serviceId) : undefined;

  function submitVehicle(e: React.FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (d.brand.trim().length < 2) er.brand = "Escribe la marca del auto.";
    if (d.model.trim().length < 1) er.model = "Escribe el modelo del auto.";
    if (!isValidPlate(d.plate)) er.plate = "Revisa la patente. Ejemplo: BBCD12.";
    if (d.year && (!/^\d{4}$/.test(d.year) || +d.year < 1950 || +d.year > new Date().getFullYear() + 1)) er.year = "Revisa el año (4 números).";
    setErrors(er);
    const first = Object.keys(er)[0];
    if (first) return document.getElementById(`b-${first}`)?.focus();
    push(3);
  }

  async function submitAll(e: React.FormEvent) {
    e.preventDefault();
    if (!api || !d.serviceId || !d.date || !d.time) return;
    const er: Record<string, string> = {};
    if (d.name.trim().length < 2) er.name = "Escribe tu nombre.";
    if (!isValidPhone(d.phone)) er.phone = "Escribe un teléfono válido.";
    if (d.email && !isValidEmail(d.email)) er.email = "Revisa el correo.";
    setErrors(er);
    const first = Object.keys(er)[0];
    if (first) return document.getElementById(`b-${first}`)?.focus();

    const req = {
      serviceId: d.serviceId,
      vehicle: { plate: d.plate, brand: d.brand.trim(), model: d.model.trim(), year: d.year ? +d.year : undefined },
      customer: { name: d.name.trim(), phone: d.phone.trim(), email: d.email.trim() || undefined },
      date: d.date,
      time: d.time,
      comment: d.comment.trim() || undefined,
      ...(hoMode === "live" ? { website: d.website } : {}),
    };
    if (Object.keys(validateAppointmentRequest(req)).length) {
      setFormError("Revisa los datos e inténtalo de nuevo.");
      return;
    }
    setSending(true);
    setFormError(null);
    try {
      const res = await api.requestAppointment(req);
      setCode(res.code);
      finish();
    } catch (err) {
      if (err instanceof HoApiError && err.code === "slot_taken") {
        setD((p) => ({ ...p, time: undefined }));
        setFormError("Esa hora ya fue tomada. Elige otra, por favor.", 3);
        back(3);
      } else if (err instanceof HoApiError && err.code === "too_many") {
        setFormError(err.message);
      } else if (err instanceof HoApiError && err.code === "unavailable" && hoMode === "demo") {
        setFormError("No hay espacio para guardar esta prueba en el navegador. Borra los datos de prueba desde H&O Admin e inténtalo otra vez.");
      } else {
        setFormError("No pudimos enviar tu solicitud. Inténtalo otra vez o llámanos.");
      }
    } finally {
      setSending(false);
    }
  }

  const heading = (text: string) => (
    <h1 ref={headingRef} tabIndex={-1} className="rise mt-5 font-display text-[2rem] font-bold leading-[1.1] tracking-tight outline-none sm:text-4xl">
      {text}
    </h1>
  );

  // ------------------------------------------------------------------ éxito
  if (step === "done" && code) {
    return (
      <div className="text-center sm:text-left">
        <svg viewBox="0 0 80 80" className="mx-auto size-20 text-gold sm:mx-0" aria-hidden="true">
          <circle cx="40" cy="40" r="36" fill="none" stroke="currentColor" strokeWidth="2" className="draw-ring" />
          <path d="M24 41l11 11 21-23" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="draw-check" />
        </svg>
        <h1 ref={headingRef} tabIndex={-1} className="rise mt-6 font-display text-[2rem] font-bold leading-[1.1] outline-none sm:text-4xl" style={{ "--i": 3 } as React.CSSProperties}>
          Solicitud recibida
        </h1>
        <p className="rise mt-3 text-xl text-ivory" style={{ "--i": 4 } as React.CSSProperties}>
          H&amp;O revisará tu solicitud y confirmará tu hora.
        </p>
        <div className="rise mt-8 rounded-md border border-gold/30 bg-navy-900 p-5 text-left" style={{ "--i": 5 } as React.CSSProperties}>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-silver">Tu referencia</p>
          <p className="mt-1 font-display text-3xl font-bold tracking-wider text-gold-light">{code}</p>
          <dl className="mt-5 grid gap-3 text-lg">
            <Row k="Servicio" v={service?.title ?? ""} />
            <Row k="Auto" v={`${d.brand} ${d.model} · ${formatPlate(d.plate)}`} />
            <Row k="Hora solicitada" v={`${formatDateLong(d.date!)}, ${d.time}`} />
          </dl>
          <p className="mt-5 border-t border-gold/20 pt-4 text-base text-silver">
            Esta hora todavía <strong className="text-ivory">no está confirmada</strong>. Guarda tu referencia por si necesitas consultar.
          </p>
        </div>
        <div className="rise mt-8 flex flex-col gap-3 sm:flex-row" style={{ "--i": 6 } as React.CSSProperties}>
          <Link href="/" className={`${primaryBtn} sm:w-auto`}>Volver al inicio</Link>
          <ContactChooser kind="whatsapp" className="press inline-flex min-h-16 items-center justify-center rounded-md border-2 border-gold/80 px-6 text-base font-bold text-ivory hover:bg-gold hover:text-navy-950">
            Consultar por WhatsApp
          </ContactChooser>
        </div>
      </div>
    );
  }

  const n = step === "done" ? 4 : step;

  return (
    <div>
      <Progress step={n} total={4} />
      {heading(TITLES[n - 1])}

      {/* ------------------------------------------------------------ 1. servicio */}
      {step === 1 && (
        <div>
          <p className="mt-3 text-lg text-silver">Toca el servicio que necesitas.</p>
          <ul className="mt-6 flex flex-col gap-3">
            {bookableServices.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => {
                    set("serviceId", s.id);
                    push(2);
                  }}
                  className="press group flex min-h-24 w-full items-center gap-5 rounded-md border border-gold/30 bg-navy-900 px-5 py-4 text-left hover:border-gold hover:bg-navy-800"
                >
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
          <div className="mt-8 rounded-md border border-gold/20 p-5">
            <p className="text-lg font-semibold">¿Necesitas otra cosa?</p>
            <p className="mt-1 text-base text-silver">Carrocería, pintura y consignación se ven primero con una cotización o una conversación.</p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <Link href="/cotizar" className="press inline-flex min-h-14 items-center justify-center rounded-md border-2 border-gold/80 px-6 text-base font-bold hover:bg-gold hover:text-navy-950">Cotizar mi servicio</Link>
              <ContactChooser kind="whatsapp" className="press inline-flex min-h-14 items-center justify-center rounded-md px-6 text-base font-semibold text-gold-light underline decoration-gold/60 underline-offset-4">
                Hablar con Diego o Cristóbal
              </ContactChooser>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------ 2. vehículo */}
      {step === 2 && (
        <form onSubmit={submitVehicle} noValidate>
          <p className="mt-3 text-lg text-silver">Servicio elegido: <strong className="text-ivory">{service?.title}</strong></p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <Field id="b-plate" label="Patente" hint="Se usa para identificar tu auto." error={errors.plate}>
              <input id="b-plate" name="patente" value={d.plate} onChange={(e) => set("plate", e.target.value.toUpperCase())} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={8} placeholder="Ej: BBCD12" aria-invalid={!!errors.plate} aria-describedby={`b-plate-hint${errors.plate ? " b-plate-error" : ""}`} className={`${inputClass} font-bold tracking-widest`} />
            </Field>
            <Field id="b-year" label="Año" optional error={errors.year}>
              <input id="b-year" name="anio" value={d.year} onChange={(e) => set("year", e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" placeholder="Ej: 2018" aria-invalid={!!errors.year} className={inputClass} />
            </Field>
            <Field id="b-brand" label="Marca" error={errors.brand}>
              <input id="b-brand" name="marca" value={d.brand} onChange={(e) => set("brand", e.target.value)} autoComplete="off" placeholder="Ej: Toyota" aria-invalid={!!errors.brand} className={inputClass} />
            </Field>
            <Field id="b-model" label="Modelo" error={errors.model}>
              <input id="b-model" name="modelo" value={d.model} onChange={(e) => set("model", e.target.value)} autoComplete="off" placeholder="Ej: Hilux" aria-invalid={!!errors.model} className={inputClass} />
            </Field>
          </div>
          <StickyActions>
            <button type="submit" className={primaryBtn}>Continuar <ArrowRight size={22} weight="bold" aria-hidden="true" /></button>
            <button type="button" onClick={() => back(1)} className={`${ghostBtn} mt-2 w-full`}><ArrowLeft size={20} aria-hidden="true" /> Cambiar servicio</button>
          </StickyActions>
        </form>
      )}

      {/* ------------------------------------------------------------ 3. fecha y hora */}
      {step === 3 && (
        <div>
          <p className="mt-3 text-lg text-silver">Estas son las horas libres. Tú pides una y H&amp;O la confirma.</p>
          {notice && <p role="note" className="mt-3 rounded-md border border-gold/40 bg-gold/10 px-4 py-2.5 text-base font-semibold text-gold-light">{notice}</p>}
          {formError && <p role="alert" className="mt-4 rounded-md border border-[#ff9b8f]/60 bg-[#ff9b8f]/10 p-4 text-base font-semibold text-[#ffb3a8]">{formError}</p>}

          {loadError && (
            <div role="alert" className="mt-6 rounded-md border border-gold/30 p-5">
              <p className="text-lg font-semibold">No pudimos cargar las horas.</p>
              <button type="button" onClick={() => { setLoadError(false); loadAvailability(); }} className={`${primaryBtn} mt-4 sm:w-auto`}>Reintentar</button>
            </div>
          )}

          {!loadError && !availability && (
            <div className="mt-6 grid grid-cols-3 gap-3" aria-busy="true" aria-label="Cargando horas">
              {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-20 animate-pulse rounded-md bg-ivory/10 motion-reduce:animate-none" />)}
            </div>
          )}

          {availability && days.length === 0 && (
            <div className="mt-6 rounded-md border border-gold/30 p-5">
              <p className="text-lg font-semibold">Por ahora no hay horas disponibles.</p>
              <p className="mt-1 text-base text-silver">Llámanos o escríbenos y lo resolvemos contigo.</p>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <ContactChooser kind="call" className={`${primaryBtn} sm:w-auto`}>Llamar</ContactChooser>
                <ContactChooser kind="whatsapp" className="press inline-flex min-h-16 items-center justify-center rounded-md border-2 border-gold/80 px-6 text-base font-bold hover:bg-gold hover:text-navy-950">WhatsApp</ContactChooser>
              </div>
            </div>
          )}

          {availability && days.length > 0 && (
            <>
              <div className="mt-6 flex items-center justify-between">
                <h2 className="text-lg font-semibold">Día</h2>
                <div className="flex gap-2">
                  <button type="button" aria-label="Días anteriores" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="press inline-flex size-12 items-center justify-center rounded-md border border-gold/40 text-gold-light disabled:opacity-30"><CaretLeft size={22} /></button>
                  <button type="button" aria-label="Más días" disabled={(page + 1) * DAYS_PER_PAGE >= days.length} onClick={() => setPage((p) => p + 1)} className="press inline-flex size-12 items-center justify-center rounded-md border border-gold/40 text-gold-light disabled:opacity-30"><CaretRight size={22} /></button>
                </div>
              </div>
              <div role="group" aria-label="Día" className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-6">
                {days.slice(page * DAYS_PER_PAGE, (page + 1) * DAYS_PER_PAGE).map((day) => {
                  const f = formatDayShort(day);
                  const on = activeDate === day;
                  return (
                    <button key={day} type="button" aria-pressed={on} onClick={() => setD((p) => ({ ...p, date: day, time: undefined }))} className={`press flex min-h-20 flex-col items-center justify-center rounded-md border px-1 ${on ? "border-gold bg-gold text-navy-950" : "border-gold/40 bg-navy-900 hover:border-gold"}`}>
                      <span className="text-sm font-semibold uppercase tracking-wider">{f.weekday}</span>
                      <span className="font-display text-2xl font-bold leading-none">{f.day}</span>
                      <span className="text-sm">{f.month}</span>
                    </button>
                  );
                })}
              </div>

              {activeDate && availability?.[activeDate] && (
                <div className="mt-8">
                  <h2 className="text-lg font-semibold">Hora el {formatDateLong(activeDate)}</h2>
                  <div role="group" aria-label="Hora" className="mt-3 grid grid-cols-3 gap-3">
                    {availability[activeDate].map((t) => {
                      const on = d.time === t;
                      return (
                        <button key={t} type="button" aria-pressed={on} onClick={() => set("time", t)} className={`press min-h-16 rounded-md border font-display text-xl font-bold ${on ? "border-gold bg-gold text-navy-950" : "border-gold/40 bg-navy-900 hover:border-gold"}`}>
                          {t}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          <StickyActions>
            <button type="button" disabled={!activeDate || !d.time} onClick={() => { setD((p) => ({ ...p, date: activeDate })); push(4); }} className={primaryBtn}>
              Continuar <ArrowRight size={22} weight="bold" aria-hidden="true" />
            </button>
            {!d.time && availability && days.length > 0 && <p className="mt-2 text-center text-base text-silver">Elige una hora para continuar.</p>}
            <button type="button" onClick={() => back(2)} className={`${ghostBtn} mt-2 w-full`}><ArrowLeft size={20} aria-hidden="true" /> Volver a mi auto</button>
          </StickyActions>
        </div>
      )}

      {/* ------------------------------------------------------------ 4. datos */}
      {step === 4 && (
        <form onSubmit={submitAll} noValidate>
          <div className="mt-6 rounded-md border border-gold/30 bg-navy-900 p-5">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-silver">Tu solicitud</p>
            <dl className="mt-3 grid gap-3 text-lg">
              <Row k="Servicio" v={service?.title ?? ""} action={<button type="button" className="inline-flex min-h-12 min-w-12 items-center justify-center px-2 text-base font-semibold text-gold-light underline underline-offset-4" onClick={() => push(1)}>Cambiar</button>} />
              <Row k="Auto" v={`${d.brand} ${d.model} · ${formatPlate(d.plate)}`} action={<button type="button" className="inline-flex min-h-12 min-w-12 items-center justify-center px-2 text-base font-semibold text-gold-light underline underline-offset-4" onClick={() => push(2)}>Cambiar</button>} />
              <Row k="Hora" v={`${formatDateLong(d.date!)}, ${d.time}`} action={<button type="button" className="inline-flex min-h-12 min-w-12 items-center justify-center px-2 text-base font-semibold text-gold-light underline underline-offset-4" onClick={() => push(3)}>Cambiar</button>} />
            </dl>
          </div>

          <div className="mt-6 grid gap-5">
            {hoMode === "live" && (
              // Honeypot: invisible y fuera del orden de tabulación. Una persona nunca lo llena; un bot sí.
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label htmlFor="b-website">No completar este campo</label>
                <input id="b-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={d.website} onChange={(e) => set("website", e.target.value)} />
              </div>
            )}
            <Field id="b-name" label="Nombre" error={errors.name}>
              <input id="b-name" name="nombre" value={d.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" aria-invalid={!!errors.name} className={inputClass} />
            </Field>
            <Field id="b-phone" label="Teléfono" error={errors.phone}>
              <input id="b-phone" name="telefono" type="tel" inputMode="tel" autoComplete="tel" value={d.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+56 9 1234 5678" aria-invalid={!!errors.phone} className={inputClass} />
            </Field>
            <Field id="b-email" label="Correo" optional error={errors.email}>
              <input id="b-email" name="correo" type="email" inputMode="email" autoComplete="email" value={d.email} onChange={(e) => set("email", e.target.value)} aria-invalid={!!errors.email} className={inputClass} />
            </Field>
            <Field id="b-comment" label="¿Quieres contarnos algo?" optional>
              <textarea id="b-comment" name="comentario" rows={3} maxLength={500} value={d.comment} onChange={(e) => set("comment", e.target.value)} className={`${inputClass} py-3`} />
            </Field>
          </div>

          {formError && <p role="alert" className="mt-5 rounded-md border border-[#ff9b8f]/60 bg-[#ff9b8f]/10 p-4 text-base font-semibold text-[#ffb3a8]">{formError}</p>}
          <p className="mt-5 text-base text-silver">Esto es una <strong className="text-ivory">solicitud de hora</strong>. H&amp;O la revisará y te confirmará. Usaremos tus datos solo para gestionarla.</p>

          <StickyActions>
            <button type="submit" disabled={sending} className={primaryBtn}>
              <PaperPlaneTilt size={22} weight="bold" aria-hidden="true" /> {sending ? "Enviando…" : "Enviar solicitud"}
            </button>
            <button type="button" onClick={() => back(3)} className={`${ghostBtn} mt-2 w-full`}><ArrowLeft size={20} aria-hidden="true" /> Volver a la hora</button>
          </StickyActions>
        </form>
      )}
    </div>
  );
}

function Row({ k, v, action }: { k: string; v: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <dt className="text-sm text-silver">{k}</dt>
        <dd className="font-semibold">{v}</dd>
      </div>
      {action}
    </div>
  );
}
