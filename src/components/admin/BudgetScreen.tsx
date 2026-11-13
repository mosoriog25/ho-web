"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BUDGET_SERVICES, budgetTotal, type SavedBudget } from "@/lib/budget";
import { formatClp, parseAmount } from "@/lib/manual-quote";
import { useAdminData } from "@/lib/data/use-admin";
import type { Quote } from "@/lib/data/types";
import { btnOutline, btnPrimary, EmptyState, LoadingState } from "./ui";

type Row = { id:string; description:string; quantity:string; price:string };
const rowsFor=(service:string):Row[] => (BUDGET_SERVICES.find(s=>s.id===service)??BUDGET_SERVICES[0]).rows.map(description=>({id:crypto.randomUUID(),description,quantity:"1",price:""}));
export default function BudgetScreen(){
  const {id}=useParams<{id:string}>();const data=useAdminData();if(!data.ready)return <LoadingState/>;
  const q=data.quotes.find(x=>x.id===id);if(!q)return <EmptyState title="No encontramos la cotización"/>;
  return <Editor key={id} q={q}/>;
}
function Editor({q}:{q:Quote}){
  const initial=q.serviceId==="lavado"?"detailing":q.serviceId==="reparaciones"?"mantencion":BUDGET_SERVICES.some(s=>s.id===q.serviceId)?q.serviceId:"otro";
  const [service,setService]=useState<string>(initial),[rows,setRows]=useState<Row[]>(()=>rowsFor(initial));
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[saved,setSaved]=useState<SavedBudget[]>([]),[file,setFile]=useState<File|null>(null),[url,setUrl]=useState("");
  const requestId=useRef<string|null>(null), objectUrl=useRef("");
  const refresh=async()=>{const r=await fetch(`/api/admin/quotes/${q.id}/budgets`,{cache:"no-store"});const b=await r.json();if(!r.ok)throw Error(b.error?.message??"No pudimos cargar los presupuestos.");setSaved(b.budgets);};
  useEffect(()=>{let active=true;fetch(`/api/admin/quotes/${q.id}/budgets`,{cache:"no-store"}).then(async r=>{const b=await r.json();if(!r.ok)throw Error(b.error?.message??"No pudimos cargar los presupuestos.");if(active)setSaved(b.budgets);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[q.id]);
  useEffect(()=>()=>{if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);},[]);
  const edit=(next:Row[])=>{setRows(next);setFile(null);setUrl("");if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current="";setError("");requestId.current=null;};
  const selected=rows.filter(r=>r.price.trim()!=="");
  const items=selected.map(r=>({description:r.description,quantity:Number(r.quantity),unitPrice:parseAmount(r.price)??NaN}));
  const valid=items.length>0&&items.every(r=>r.description.trim()&&Number.isSafeInteger(r.quantity)&&r.quantity>=1&&r.quantity<=999&&Number.isSafeInteger(r.unitPrice)&&r.unitPrice>=0);
  const total=valid?budgetTotal(items):null;
  const getPdf=async(id:string)=>{const r=await fetch(`/api/admin/budgets/${id}/pdf`,{cache:"no-store"});if(!r.ok){const b=await r.json();throw Error(b.error?.message??"No pudimos generar el PDF.");}const next=new File([await r.blob()],`Presupuesto-${q.code}.pdf`,{type:"application/pdf"});if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current=URL.createObjectURL(next);setUrl(objectUrl.current);setFile(next);};
  const generate=async()=>{setBusy(true);setError("");try{requestId.current??=crypto.randomUUID();const r=await fetch(`/api/admin/quotes/${q.id}/budgets`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:requestId.current,serviceId:service,items})});const b=await r.json();if(!r.ok)throw Error(b.error?.message??"No pudimos guardar el presupuesto.");await getPdf(b.id);await refresh();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
  const share=async()=>{if(!file)return;try{if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});else{const a=document.createElement("a");a.href=url;a.download=file.name;a.click();}}catch(e){if((e as Error).name!=="AbortError")setError("No pudimos compartir. Usa «Abrir PDF» y compártelo desde allí.");}};
  return <div className="flex flex-col gap-5">
    <Link href={`/admin/cotizaciones/${q.id}`} className="press inline-flex min-h-12 items-center self-start text-lg font-bold underline decoration-orange underline-offset-4">Volver a la cotización</Link>
    <header><h1 className="font-display text-3xl font-extrabold">Hacer presupuesto</h1><p className="mt-2 text-lg font-semibold">{q.customer.name} · {q.code}</p><p className="text-graphite">{[q.vehicle?.brand,q.vehicle?.model,q.vehicle?.plate].filter(Boolean).join(" · ")}</p></header>
    <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4 disabled:opacity-60">
      <label className="text-lg font-bold">Servicio<select value={service} onChange={e=>{if(rows.some(r=>r.price.trim())&&!window.confirm("Cambiar de servicio borra los montos de esta ficha. ¿Continuar?"))return;setService(e.target.value);edit(rowsFor(e.target.value));}} className="mt-2 min-h-14 w-full rounded-lg border-2 border-steel bg-white px-3 text-base">{BUDGET_SERVICES.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <p className="text-graphite">Pon el precio de cada trabajo. Deja vacío lo que no vas a cobrar.</p>
      {rows.map((row,i)=><div key={row.id} className="rounded-xl border border-mist bg-white p-4">
        <div className="flex items-start gap-2"><label className="min-w-0 flex-1 text-sm font-bold">Repuesto o trabajo<input aria-label={`Concepto ${i+1}`} maxLength={160} value={row.description} onChange={e=>edit(rows.map(r=>r.id===row.id?{...r,description:e.target.value}:r))} className="mt-1 min-h-14 w-full rounded-lg border-2 border-steel bg-white px-3 text-base focus:border-carbon"/></label><button type="button" onClick={()=>edit(rows.filter(r=>r.id!==row.id))} aria-label={`Quitar ${row.description||"fila"}`} className="mt-5 min-h-14 px-2 text-sm font-bold text-graphite underline">Quitar</button></div>
        <div className="mt-3 grid grid-cols-[6rem_1fr] gap-3"><label className="text-sm font-bold">Cantidad<input aria-label={`Cantidad ${i+1}`} type="number" min={1} max={999} step={1} inputMode="numeric" value={row.quantity} onChange={e=>edit(rows.map(r=>r.id===row.id?{...r,quantity:e.target.value}:r))} className="mt-1 min-h-14 w-full rounded-lg border-2 border-steel bg-white px-3 text-base focus:border-carbon"/></label><label className="text-sm font-bold">Precio unitario ($)<input aria-label={`Precio ${i+1}`} inputMode="numeric" placeholder="Monto" value={row.price} onChange={e=>edit(rows.map(r=>r.id===row.id?{...r,price:e.target.value}:r))} className="mt-1 min-h-14 w-full rounded-lg border-2 border-steel bg-white px-3 text-base focus:border-carbon"/></label></div>
        {row.price.trim()&&<p className="mt-2 text-right font-semibold">{Number.isSafeInteger(parseAmount(row.price))&&Number(row.quantity)>0?formatClp(Number(row.quantity)*Number(parseAmount(row.price))):"Revisa cantidad y precio"}</p>}
      </div>)}
      <button type="button" disabled={rows.length>=30} className={btnOutline} onClick={()=>edit([...rows,{id:crypto.randomUUID(),description:"",quantity:"1",price:""}])}>+ Agregar fila</button>
    </fieldset>
    <div className="flex items-center justify-between rounded-xl bg-carbon p-5 text-xl font-extrabold text-white"><span>Total</span><span>{total===null?"—":formatClp(total)}</span></div>
    {error&&<p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">{error}</p>}
    <button type="button" disabled={busy||!valid||total===null||total>999999999} className={btnPrimary} onClick={generate}>{busy?"Preparando…":"Generar PDF"}</button>
    {file&&url&&<div className="flex flex-col gap-3 rounded-xl border border-mist bg-white p-4"><p role="status" className="font-bold">PDF listo y guardado.</p><button type="button" className={btnPrimary} onClick={share}>Compartir PDF</button><a className={btnOutline} href={url} target="_blank" rel="noopener noreferrer">Abrir PDF</a><a href={url} download={file.name} className="press inline-flex min-h-12 items-center justify-center font-bold underline">Descargar PDF</a></div>}
    {saved.length>0&&<section><h2 className="mb-3 text-xl font-extrabold">Presupuestos guardados</h2><ul className="flex flex-col gap-2">{saved.map(b=><li key={b.id}><button type="button" disabled={busy} className="min-h-14 w-full rounded-lg border border-mist bg-white p-3 text-left" onClick={async()=>{setBusy(true);setError("");try{await getPdf(b.id);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}><span className="block font-bold">{b.service_name} · {formatClp(b.total)}</span><span className="text-sm text-graphite">{b.created_by_name} · {new Date(b.created_at).toLocaleDateString("es-CL")} · Abrir PDF</span></button></li>)}</ul></section>}
  </div>;
}
