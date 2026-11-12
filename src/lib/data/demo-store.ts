import type { AppNotification, Appointment, Attention, Quote, Task, TimeBlock } from "./types";

// ============================================================================
// ALMACÉN DEMO (localStorage). Datos de prueba: no son reales y no salen de este navegador.
// ============================================================================

export const DEMO_KEY = "ho-demo-v1";
const EVENT = "ho-demo-change";

export type Store = { appointments: Appointment[]; blocks: TimeBlock[]; quotes: Quote[]; attentions: Attention[]; tasks: Task[]; notifications: AppNotification[] };
export const emptyStore = (): Store => ({ appointments: [], blocks: [], quotes: [], attentions: [], tasks: [], notifications: [] });

export function readStore(): Store {
  try {
    const raw = window.localStorage.getItem(DEMO_KEY);
    if (raw) return { ...emptyStore(), ...(JSON.parse(raw) as Partial<Store>) };
  } catch {
    /* almacenamiento no disponible */
  }
  return emptyStore();
}

export function writeStore(s: Store) {
  try {
    window.localStorage.setItem(DEMO_KEY, JSON.stringify(s));
  } catch {
    /* sin persistencia */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function updateStore(fn: (s: Store) => Store) {
  writeStore(fn(readStore()));
}

/** Igual que writeStore pero avisa si no hubo espacio (las fotos demo pesan). */
export function tryWriteStore(s: Store): boolean {
  try {
    window.localStorage.setItem(DEMO_KEY, JSON.stringify(s));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(EVENT));
  return true;
}

/** Suscripción para useSyncExternalStore (misma pestaña y otras pestañas). */
export function subscribeStore(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function snapshotRaw(): string {
  try {
    return window.localStorage.getItem(DEMO_KEY) ?? "";
  } catch {
    return "";
  }
}
