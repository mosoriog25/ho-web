import type { Quote, QuoteStatus } from "./data/types";

// Seguimiento de cotizaciones: quién respondió y quién confirmó. "Respondió" sale de responded_by (la sesión de quien pulsó
// «Marcar como respondida»), NUNCA de la persona asignada.

export type TrackingTab = "todas" | "diego" | "cristobal" | "sin_responder";
export const TRACKING_TABS: { id: TrackingTab; label: string }[] = [
  { id: "todas", label: "Todas" },
  { id: "diego", label: "Diego" },
  { id: "cristobal", label: "Cristóbal" },
  { id: "sin_responder", label: "Sin responder" },
];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Etiqueta breve para la pantalla: el primer nombre ("Diego Hofer" -> "Diego"). Los datos guardan el nombre completo. */
export const shortName = (full?: string) => (full ?? "").trim().split(/\s+/)[0] ?? "";
const first = (full?: string) => norm(shortName(full));

export const respondedBy = (q: Quote, who: "diego" | "cristobal") => first(q.respondedBy) === who;
/** Sin responder = todavía nueva o en revisión. Una "respondida" antigua (sin persona registrada) NO cuenta como sin responder. */
export const isUnanswered = (q: Quote) => q.status === "nueva" || q.status === "en_revision";

export function inTab(q: Quote, tab: TrackingTab): boolean {
  if (tab === "todas") return true;
  if (tab === "sin_responder") return isUnanswered(q);
  return respondedBy(q, tab);
}

export const STATUS_FILTERS: { id: "todos" | QuoteStatus; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "nueva", label: "Nuevas" },
  { id: "en_revision", label: "En revisión" },
  { id: "respondida", label: "Respondidas" },
  { id: "confirmada", label: "Confirmadas" },
];

export function trackingList(quotes: Quote[], tab: TrackingTab, status: "todos" | QuoteStatus): Quote[] {
  return quotes.filter((q) => inTab(q, tab) && (status === "todos" || q.status === status)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const fmtWhen = (iso?: string) => (iso ? new Date(iso).toLocaleString("es-CL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
export const respondedLabel = (q: Quote) => (q.respondedBy ? `Respondida por ${shortName(q.respondedBy)}` : q.status === "respondida" || q.status === "confirmada" ? "Respondida" : "");
export const confirmedLabel = (q: Quote) => (q.status === "confirmada" ? (q.confirmedBy ? `Confirmada por ${shortName(q.confirmedBy)}` : "Confirmada") : "");
