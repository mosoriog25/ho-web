// Avisos push en el navegador (solo H&O Admin). Nada de esto pide permisos por su cuenta: el permiso se solicita únicamente
// cuando la persona toca "Activar notificaciones".

export type PushSupport =
  | "ok" // se puede activar aquí
  | "ios-install" // iPhone/iPad: hace falta agregar H&O Admin a la pantalla de inicio y abrirlo desde ahí
  | "ios-old" // iPhone/iPad con una versión anterior a la 16.4
  | "inapp" // navegador interno de otra app (WhatsApp, Instagram…)
  | "unsupported";

export const PUSH_EVENT = "ho-push-change";
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const isStandalone = () => (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia("(display-mode: standalone)").matches;

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const api = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (isIos()) {
    if (!isStandalone()) return "ios-install";
    return api ? "ok" : "ios-old";
  }
  if (/FBAN|FBAV|Instagram|Line\/|; wv\)/.test(navigator.userAgent)) return "inapp";
  return api ? "ok" : "unsupported";
}

export const permissionState = (): NotificationPermission | "unsupported" => (typeof Notification === "undefined" ? "unsupported" : Notification.permission);

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  // En desarrollo no hay service worker (solo se registra en producción): no se espera para siempre.
  return Promise.race([navigator.serviceWorker.ready, new Promise<null>((r) => setTimeout(() => r(null), 5000))]);
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  try {
    const reg = await registration();
    return reg ? await reg.pushManager.getSubscription() : null;
  } catch {
    return null;
  }
}

function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

const notify = () => window.dispatchEvent(new Event(PUSH_EVENT));
const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export type EnableResult = { ok: true } | { ok: false; reason: "denied" | "dismissed" | "unavailable" | "config" | "failed" };

/** Debe llamarse DIRECTAMENTE desde un toque (iPhone exige un gesto del usuario para pedir el permiso). */
export async function enablePush(): Promise<EnableResult> {
  if (pushSupport() !== "ok") return { ok: false, reason: "unavailable" };
  let perm = Notification.permission;
  if (perm === "default") perm = await Notification.requestPermission();
  if (perm === "denied") return { ok: false, reason: "denied" };
  if (perm !== "granted") return { ok: false, reason: "dismissed" };
  try {
    const reg = await registration();
    if (!reg) return { ok: false, reason: "unavailable" };
    const res = await fetch("/api/admin/push/key", { cache: "no-store" });
    if (!res.ok) return { ok: false, reason: res.status === 503 ? "config" : "failed" };
    const { publicKey } = (await res.json()) as { publicKey: string };
    let sub = await reg.pushManager.getSubscription();
    if (sub) {
      // Una suscripción hecha con otra clave del servidor no sirve: se rehace.
      const current = sub.options.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
      const wanted = keyBytes(publicKey);
      if (!current || current.length !== wanted.length || current.some((b, i) => b !== wanted[i])) {
        await sub.unsubscribe();
        sub = null;
      }
    }
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
    const saved = await post("/api/admin/push/subscribe", sub.toJSON());
    if (!saved.ok) {
      await sub.unsubscribe().catch(() => {});
      return { ok: false, reason: "failed" };
    }
    notify();
    return { ok: true };
  } catch {
    return { ok: false, reason: "failed" };
  }
}

/** Desactiva los avisos SOLO en este dispositivo (el servidor lo olvida y el navegador deja de recibir). */
export async function disablePush(): Promise<boolean> {
  const sub = await currentSubscription();
  let ok = true;
  if (sub) {
    try {
      ok = (await post("/api/admin/push/unsubscribe", { endpoint: sub.endpoint })).ok;
    } catch {
      ok = false;
    }
    if (ok) await sub.unsubscribe().catch(() => {});
  }
  notify();
  return ok;
}

/** Al cerrar sesión: este dispositivo deja de recibir avisos de la cuenta. Nunca bloquea el cierre de sesión. */
export async function detachPushOnLogout(): Promise<void> {
  try {
    if (permissionState() !== "granted") return;
    await Promise.race([disablePush(), new Promise((r) => setTimeout(r, 4000))]);
  } catch {
    /* cerrar sesión siempre debe funcionar */
  }
}

/** Al abrir H&O Admin con el permiso ya concedido: renueva el registro (por si el navegador cambió la suscripción). Sin ventanas. */
export async function syncPush(): Promise<void> {
  try {
    if (pushSupport() !== "ok" || permissionState() !== "granted") return;
    const sub = await currentSubscription();
    if (sub) await post("/api/admin/push/subscribe", sub.toJSON());
  } catch {
    /* silencioso */
  }
}

export async function sendTestPush(): Promise<"sent" | "none" | "failed"> {
  try {
    const res = await post("/api/admin/push/test", {});
    if (!res.ok) return "failed";
    const r = (await res.json()) as { sent: number };
    return r.sent > 0 ? "sent" : "none";
  } catch {
    return "failed";
  }
}

export function deviceLabel(ua: string | null): string {
  const u = ua ?? "";
  const os = /iPhone/.test(u) ? "iPhone" : /iPad/.test(u) ? "iPad" : /Android/.test(u) ? "Android" : /Windows/.test(u) ? "Windows" : /Mac OS X|Macintosh/.test(u) ? "Mac" : /Linux/.test(u) ? "Linux" : "Dispositivo";
  const br = /Edg\//.test(u) ? "Edge" : /SamsungBrowser/.test(u) ? "Samsung Internet" : /Firefox|FxiOS/.test(u) ? "Firefox" : /Chrome|CriOS/.test(u) ? "Chrome" : /Safari/.test(u) ? "Safari" : "";
  return br && os !== "iPhone" && os !== "iPad" ? `${os} · ${br}` : os;
}
