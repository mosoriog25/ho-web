"use client";

import { useEffect } from "react";

/** Registra el service worker de H&O Admin (solo producción; ver src/app/admin/sw.js/route.ts: no cachea datos). */
export default function PwaBoot() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/admin/sw.js", { scope: "/admin" }).catch(() => {
      /* sin service worker la app funciona igual; solo no muestra la página de "sin conexión" */
    });
  }, []);
  return null;
}
