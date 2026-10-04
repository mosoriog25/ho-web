"use client";

import { useMemo, useSyncExternalStore } from "react";
import { hoMode } from "@/config/booking";
import { buildCustomers } from "../customers";
import { demoAdminApi } from "./demo-admin";
import { emptyStore, readStore, snapshotRaw, subscribeStore } from "./demo-store";
import { HoApiError, type HoAdminApi } from "./types";

/**
 * Datos del Admin. Hoy: demo (localStorage, reactivo). En producción este hook leerá de
 * Supabase; las pantallas solo dependen de lo que devuelve.
 */
const live = hoMode === "live";
const noSubscribe = () => () => {};

export function useAdminData() {
  // En live NUNCA se lee localStorage: nada del Admin real depende de este navegador (G3 conecta Supabase).
  const raw = useSyncExternalStore(live ? noSubscribe : subscribeStore, live ? () => "" : snapshotRaw, () => null);
  return useMemo(() => {
    const ready = raw !== null;
    const store = ready && !live ? readStore() : emptyStore();
    return { ready, ...store, customers: buildCustomers(store.appointments, store.quotes) };
  }, [raw]);
}

const notConnected = async () => {
  throw new HoApiError("unavailable", "El Admin todavía no está conectado a los datos reales.");
};
export const adminApi: HoAdminApi = live
  ? { setAppointmentStatus: notConnected, completeAppointment: notConnected, rescheduleAppointment: notConnected, blockSlot: notConnected, unblock: notConnected, setQuoteStatus: notConnected }
  : demoAdminApi;
