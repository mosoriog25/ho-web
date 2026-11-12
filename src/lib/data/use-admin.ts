"use client";

import { useMemo, useSyncExternalStore } from "react";
import { bookingRules, hoMode } from "@/config/booking";
import { toViews } from "../attentions";
import { buildCustomers } from "../customers";
import { DEMO_TEAM, demoAdminApi } from "./demo-admin";
import { emptyStore, readStore, snapshotRaw, subscribeStore } from "./demo-store";
import { getAdminState, liveAdminApi, refreshAdminData, SERVER_STATE, subscribeAdmin, type AdminRules } from "./live-admin";
import type { HoAdminApi, TeamMember } from "./types";

/**
 * Datos del Admin. Las pantallas solo dependen de lo que devuelve este hook.
 *  demo: localStorage (reactivo).
 *  live: Supabase con la sesión del personal (RLS), lectura compartida + refresco al volver a la pestaña y cada 30 s.
 *        Nunca se lee localStorage en live.
 */
const demoRules: AdminRules = bookingRules;

function useDemoAdminData() {
  const raw = useSyncExternalStore(subscribeStore, snapshotRaw, () => null);
  return useMemo(() => {
    const ready = raw !== null;
    const store = ready ? readStore() : emptyStore();
    return { ready, error: false, expired: false, testRules: false, team: DEMO_TEAM as unknown as TeamMember[], rules: demoRules, attentionsReady: true, refresh: async () => {}, ...store, attentionViews: toViews(store.attentions, store.quotes), customers: buildCustomers(store.appointments, store.quotes) };
  }, [raw]);
}

function useLiveAdminData() {
  const s = useSyncExternalStore(subscribeAdmin, getAdminState, () => SERVER_STATE);
  return useMemo(() => {
    const store = s.data ?? { ...emptyStore(), rules: demoRules, testRules: false, team: [] as TeamMember[], attentionsReady: true };
    return {
      ready: s.ready,
      error: s.error,
      expired: s.expired,
      team: store.team,
      testRules: store.testRules,
      rules: store.rules,
      refresh: refreshAdminData,
      appointments: store.appointments,
      blocks: store.blocks,
      quotes: store.quotes,
      attentions: store.attentions,
      attentionsReady: store.attentionsReady,
      attentionViews: toViews(store.attentions, store.quotes),
      customers: buildCustomers(store.appointments, store.quotes),
    };
  }, [s]);
}

// hoMode es una constante de compilación: la elección no cambia entre renders.
export const useAdminData = hoMode === "live" ? useLiveAdminData : useDemoAdminData;

export const adminApi: HoAdminApi = hoMode === "live" ? liveAdminApi : demoAdminApi;
