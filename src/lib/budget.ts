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
export function parseBudget(value: unknown): BudgetInput | null {
  if (!value || typeof value !== "object") return null;
  const b = value as BudgetInput;
  if (typeof b.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(b.id)) return null;
  if (!BUDGET_SERVICES.some(s => s.id === b.serviceId) || !Array.isArray(b.items) || b.items.length < 1 || b.items.length > 30) return null;
  const items: BudgetItem[] = [];
  for (const r of b.items) {
    if (!r || typeof r.description !== "string" || !r.description.trim() || r.description.trim().length > 160 || !Number.isSafeInteger(r.quantity) || r.quantity < 1 || r.quantity > 999 || !Number.isSafeInteger(r.unitPrice) || r.unitPrice < 0 || r.unitPrice > 999_999_999) return null;
    items.push({ description: r.description.trim(), quantity: r.quantity, unitPrice: r.unitPrice });
  }
  if (budgetTotal(items) > 999_999_999) return null;
  return { id: b.id, serviceId: b.serviceId, items };
}
