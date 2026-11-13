export const BUDGET_SERVICES = [
  { id: "mantencion", name: "Mecánica y mantención", rows: ["Repuestos", "Insumos", "Mano de obra"] },
  { id: "revision-tecnica", name: "Revisión técnica", rows: ["Costo de planta", "Gestión", "Retiro y entrega"] },
  { id: "carroceria-pintura", name: "Carrocería y pintura", rows: ["Reparación", "Materiales", "Pintura", "Mano de obra"] },
  { id: "electricidad", name: "Electricidad automotriz", rows: ["Diagnóstico", "Componentes", "Instalación"] },
  { id: "vidrios", name: "Vidrios", rows: ["Vidrio", "Instalación", "Calibración"] },
  { id: "detailing", name: "Detailing", rows: ["Limpieza interior", "Pulido", "Protección"] },
  { id: "consignacion", name: "Consignación", rows: ["Comisión", "Gastos adicionales"] },
  { id: "otro", name: "Otro servicio", rows: ["Trabajo"] },
] as const;
export type BudgetItem = { description: string; quantity: number; unitPrice: number };
export type BudgetInput = { id: string; serviceId: string; items: BudgetItem[] };
export type SavedBudget = { id: string; service_name: string; items: BudgetItem[]; total: number; created_at: string; created_by_name: string; customer_name: string; vehicle: string; quote_code: string };
export const budgetTotal = (items: BudgetItem[]) => items.reduce((sum, row) => sum + row.quantity * row.unitPrice, 0);
/** Valida y normaliza las filas de un presupuesto (compartido por el flujo de cotización y el presupuesto directo). */
export function parseItems(value: unknown): BudgetItem[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 30) return null;
  const items: BudgetItem[] = [];
  for (const r of value) {
    if (!r || typeof r.description !== "string" || !r.description.trim() || r.description.trim().length > 160 || !Number.isSafeInteger(r.quantity) || r.quantity < 1 || r.quantity > 999 || !Number.isSafeInteger(r.unitPrice) || r.unitPrice < 0 || r.unitPrice > 999_999_999) return null;
    items.push({ description: r.description.trim(), quantity: r.quantity, unitPrice: r.unitPrice });
  }
  if (budgetTotal(items) > 999_999_999) return null;
  return items;
}
export function parseBudget(value: unknown): BudgetInput | null {
  if (!value || typeof value !== "object") return null;
  const b = value as BudgetInput;
  if (typeof b.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(b.id)) return null;
  if (!BUDGET_SERVICES.some(s => s.id === b.serviceId)) return null;
  const items = parseItems(b.items);
  if (!items) return null;
  return { id: b.id, serviceId: b.serviceId, items };
}

/** Presupuesto directo (desde el inicio del Admin): no pertenece a ninguna cotización y no se guarda. */
export type DirectBudgetInput = { serviceId: string; items: BudgetItem[]; customerName: string; vehicle: string; reference: string };
export function parseDirectBudget(value: unknown): DirectBudgetInput | null {
  if (!value || typeof value !== "object") return null;
  const b = value as Record<string, unknown>;
  if (typeof b.serviceId !== "string" || !BUDGET_SERVICES.some(s => s.id === b.serviceId)) return null;
  const text = (v: unknown, max: number) => (typeof v === "string" && v.trim().length <= max ? v.trim() : null);
  const customerName = text(b.customerName, 120), vehicle = text(b.vehicle ?? "", 120), reference = text(b.reference ?? "", 30);
  if (!customerName || customerName.length < 2 || vehicle === null || reference === null) return null;
  const items = parseItems(b.items);
  if (!items) return null;
  return { serviceId: b.serviceId, items, customerName, vehicle, reference };
}
