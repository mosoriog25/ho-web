"use client";

import { useMemo, useSyncExternalStore } from "react";
import { buildCustomers } from "../customers";
import { demoAdminApi } from "./demo-admin";
import { emptyStore, readStore, snapshotRaw, subscribeStore } from "./demo-store";
import type { HoAdminApi } from "./types";

/**
 * Datos del Admin. Hoy: demo (localStorage, reactivo). En producción este hook leerá de
 * Supabase; las pantallas solo dependen de lo que devuelve.
 */
export function useAdminData() {
  const raw = useSyncExternalStore(subscribeStore, snapshotRaw, () => null);
  return useMemo(() => {
    const ready = raw !== null;
    const store = ready ? readStore() : emptyStore();
    return { ready, ...store, customers: buildCustomers(store.appointments, store.quotes) };
  }, [raw]);
}

export const adminApi: HoAdminApi = demoAdminApi;
