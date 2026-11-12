"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { bookingRules, hoMode } from "@/config/booking";
import { toViews } from "../attentions";
import { buildCustomers } from "../customers";
import { DEMO_TEAM, demoAdminApi, runDemoReminders } from "./demo-admin";
import { emptyStore, readStore, snapshotRaw, subscribeStore } from "./demo-store";
import { getAdminState, liveAdminApi, refreshAdminData, SERVER_STATE, subscribeAdmin, type AdminRules } from "./live-admin";
import type { HoAdminApi, StaffRole, TeamMember } from "./types";

/**
 * Datos del Admin. Las pantallas solo dependen de lo que devuelve este hook.
 *  demo: localStorage (reactivo).
 *  live: Supabase con la sesión del personal (RLS), lectura compartida + refresco al volver a la pestaña y cada 30 s.
 *        Nunca se lee localStorage en live.
 */
const demoRules: AdminRules = bookingRules;

const subscribeDemoUser = (cb: () => void) => {
  window.addEventListener("ho-user-change", cb);
  return () => window.removeEventListener("ho-user-change", cb);
};
const demoUser = () => {
  try {
    return window.localStorage.getItem("ho-demo-user") === "Cristóbal" ? "Cristóbal" : "Diego";
  } catch {
    return "Diego";
  }
};

function useDemoAdminData() {
  const raw = useSyncExternalStore(subscribeStore, snapshotRaw, () => null);
  const user = useSyncExternalStore(subscribeDemoUser, demoUser, () => "Diego");
  useEffect(() => {
    // Demo: los recordatorios se generan aquí mientras el Admin está abierto (en live lo hace el servidor).
    runDemoReminders();
    const t = window.setInterval(() => runDemoReminders(), 15_000);
    return () => window.clearInterval(t);
  }, []);
  return useMemo(() => {
    const ready = raw !== null;
    const store = ready ? readStore() : emptyStore();
    const notifications = store.notifications.filter((n) => n.userId === user).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return {
      ready, error: false, expired: false, testRules: false, team: DEMO_TEAM as unknown as TeamMember[], rules: demoRules, attentionsReady: true, tasksReady: true, refresh: async () => {}, ...store,
      notifications, unreadCount: notifications.filter((n) => !n.readAt).length, me: { id: user, role: "owner" as StaffRole },
      attentionViews: toViews(store.attentions, store.quotes), customers: buildCustomers(store.appointments, store.quotes),
    };
  }, [raw, user]);
}

function useLiveAdminData() {
  const s = useSyncExternalStore(subscribeAdmin, getAdminState, () => SERVER_STATE);
  return useMemo(() => {
    const store = s.data ?? { ...emptyStore(), rules: demoRules, testRules: false, team: [] as TeamMember[], attentionsReady: true, tasksReady: true, unreadCount: 0, me: null };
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
      tasksReady: store.tasksReady,
      tasks: store.tasks,
      notifications: store.notifications,
      unreadCount: store.unreadCount,
      me: store.me,
      attentionViews: toViews(store.attentions, store.quotes),
      customers: buildCustomers(store.appointments, store.quotes),
    };
  }, [s]);
}

// hoMode es una constante de compilación: la elección no cambia entre renders.
export const useAdminData = hoMode === "live" ? useLiveAdminData : useDemoAdminData;

export const adminApi: HoAdminApi = hoMode === "live" ? liveAdminApi : demoAdminApi;
