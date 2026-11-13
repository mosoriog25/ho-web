"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BUDGET_SERVICES, budgetTotal } from "@/lib/budget";
import { formatClp, parseAmount } from "@/lib/manual-quote";
import { btnOutline, btnPrimary } from "./ui";

/**
 * Presupuesto PDF independiente (desde el inicio). Mismo motor y mismo documento que el flujo de cotizaciones,
 * pero sin cotización: NO crea registros, atenciones ni nada en Supabase. El PDF se arma en el servidor y se descarga.
 */
type Row = { id: string; description: string; quantity: string; price: string };
const rowsFor = (service: string): Row[] => (BUDGET_SERVICES.find((s) => s.id === service) ?? BUDGET_SERVICES[0]).rows.map((description) => ({ id: crypto.randomUUID(), description, quantity: "1", price: "" }));
const field = "mt-1 min-h-14 w-full rounded-lg border-2 border-steel bg-white px-3 text-base focus:border-carbon";

export default function DirectBudgetScreen() {
  const [service, setService] = useState<string>(BUDGET_SERVICES[0].id);
  const [rows, setRows] = useState<Row[]>(() => rowsFor(BUDGET_SERVICES[0].id));
  const [customer, setCustomer] = useState(""), [vehicle, setVehicle] = useState(""), [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [file, setFile] = useState<File | null>(null), [url, setUrl] = useState("");
  const objectUrl = useRef("");
  useEffect(() => () => { if (objectUrl.current) URL.revokeObjectURL(objectUrl.current); }, []);

  const clear = () => { setFile(null); setUrl(""); if (objectUrl.current) URL.revokeObjectURL(objectUrl.current); objectUrl.current = ""; setError(""); };
  const editRows = (next: Row[]) => { setRows(next); clear(); };
  const items = rows.filter((r) => r.price.trim() !== "").map((r) => ({ description: r.description, quantity: Number(r.quantity), unitPrice: parseAmount(r.price) ?? NaN }));
  const valid = items.length > 0 && items.every((r) => r.description.trim() && Number.isSafeInteger(r.quantity) && r.quantity >= 1 && r.quantity <= 999 && Number.isSafeInteger(r.unitPrice) && r.unitPrice >= 0);
  const total = valid ? budgetTotal(items) : null;
  const ready = valid && total !== null && total <= 999999999 && customer.trim().length >= 2;

  const generate = async () => {
    setBusy(true); setError("");
    try {
      const r = await fetch("/api/admin/budgets/direct/pdf", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ serviceId: service, items, customerName: customer, vehicle, reference }) });
      if (!r.ok) { const b = await r.json().catch(() => null); throw Error(b?.error?.message ?? "No pudimos generar el PDF."); }
      const next = new File([await r.blob()], `Presupuesto-HO-${customer.trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "cliente"}.pdf`, { type: "application/pdf" });
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = URL.createObjectURL(next); setUrl(objectUrl.current); setFile(next);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const share = async () => {
    if (!file) return;
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = document.createElement("a"); a.href = url; a.download = file.name; a.click(); }
    } catch (e) { if ((e as Error).name !== "AbortError") setError("No pudimos compartir. Usa «Abrir PDF» y compártelo desde allí."); }
  };

  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin" className="press inline-flex min-h-12 items-center self-start text-lg font-bold underline decoration-orange underline-offset-4">Volver al inicio</Link>
      <header><h1 className="font-display text-3xl font-extrabold">Crear presupuesto PDF</h1><p className="mt-2 text-graphite">Sin cotización: no se guarda nada en el sistema.</p></header>
      <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4 disabled:opacity-60">
        <label className="text-sm font-bold">Cliente<input aria-label="Cliente" maxLength={120} autoComplete="off" autoCapitalize="words" enterKeyHint="next" value={customer} onChange={(e) => { setCustomer(e.target.value); clear(); }} className={field} /></label>
        <label className="text-sm font-bold">Vehículo <span className="font-normal text-graphite">(opcional)</span><input aria-label="Vehículo" maxLength={120} autoComplete="off" autoCapitalize="characters" enterKeyHint="next" placeholder="Marca, modelo y patente" value={vehicle} onChange={(e) => { setVehicle(e.target.value); clear(); }} className={field} /></label>
        <label className="text-sm font-bold">Referencia <span className="font-normal text-graphite">(opcional)</span><input aria-label="Referencia" maxLength={30} autoComplete="off" value={reference} onChange={(e) => { setReference(e.target.value); clear(); }} className={field} /></label>
        <label className="text-lg font-bold">Servicio<select value={service} onChange={(e) => { if (rows.some((r) => r.price.trim()) && !window.confirm("Cambiar de servicio borra los montos de esta ficha. ¿Continuar?")) return; setService(e.target.value); editRows(rowsFor(e.target.value)); }} className="mt-2 min-h-14 w-full rounded-lg border-2 border-steel bg-white px-3 text-base">{BUDGET_SERVICES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <p className="text-graphite">Pon el precio de cada trabajo. Deja vacío lo que no vas a cobrar.</p>
        {rows.map((row, i) => (
          <div key={row.id} className="rounded-xl border border-mist bg-white p-4">
            <div className="flex items-start gap-2">
              <label className="min-w-0 flex-1 text-sm font-bold">Repuesto o trabajo<input aria-label={`Concepto ${i + 1}`} maxLength={160} value={row.description} onChange={(e) => editRows(rows.map((r) => (r.id === row.id ? { ...r, description: e.target.value } : r)))} className={field} /></label>
              <button type="button" onClick={() => editRows(rows.filter((r) => r.id !== row.id))} aria-label={`Quitar ${row.description || "fila"}`} className="mt-5 min-h-14 px-2 text-sm font-bold text-graphite underline">Quitar</button>
            </div>
            <div className="mt-3 grid grid-cols-[6rem_1fr] gap-3">
              <label className="text-sm font-bold">Cantidad<input aria-label={`Cantidad ${i + 1}`} type="number" min={1} max={999} step={1} inputMode="numeric" value={row.quantity} onChange={(e) => editRows(rows.map((r) => (r.id === row.id ? { ...r, quantity: e.target.value } : r)))} className={field} /></label>
              <label className="text-sm font-bold">Precio unitario ($)<input aria-label={`Precio ${i + 1}`} inputMode="numeric" placeholder="Monto" value={row.price} onChange={(e) => editRows(rows.map((r) => (r.id === row.id ? { ...r, price: e.target.value } : r)))} className={field} /></label>
            </div>
            {row.price.trim() && <p className="mt-2 text-right font-semibold">{Number.isSafeInteger(parseAmount(row.price)) && Number(row.quantity) > 0 ? formatClp(Number(row.quantity) * Number(parseAmount(row.price))) : "Revisa cantidad y precio"}</p>}
          </div>
        ))}
        <button type="button" disabled={rows.length >= 30} className={btnOutline} onClick={() => editRows([...rows, { id: crypto.randomUUID(), description: "", quantity: "1", price: "" }])}>+ Agregar fila</button>
      </fieldset>
      <div className="flex items-center justify-between rounded-xl bg-carbon p-5 text-xl font-extrabold text-white"><span>Total</span><span>{total === null ? "—" : formatClp(total)}</span></div>
      {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">{error}</p>}
      <button type="button" disabled={busy || !ready} className={btnPrimary} onClick={generate}>{busy ? "Preparando…" : "Generar PDF"}</button>
      {file && url && (
        <div className="flex flex-col gap-3 rounded-xl border border-mist bg-white p-4">
          <p role="status" className="font-bold">PDF listo. No se guardó en el sistema.</p>
          <button type="button" className={btnPrimary} onClick={share}>Compartir PDF</button>
          <a className={btnOutline} href={url} target="_blank" rel="noopener noreferrer">Abrir PDF</a>
          <a href={url} download={file.name} className="press inline-flex min-h-12 items-center justify-center font-bold underline">Descargar PDF</a>
        </div>
      )}
      <Link href="/admin" className="press inline-flex min-h-12 items-center justify-center font-bold underline">Cancelar</Link>
    </div>
  );
}
