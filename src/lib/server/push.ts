import "server-only";
import webpush from "web-push";
import type { ServiceClient } from "@/lib/supabase/service";
import { logError } from "./api";

// Avisos push (Web Push estándar, VAPID). Todo ocurre en el servidor: las claves privadas nunca salen de aquí.
//  * La base crea un evento por cada cotización o solicitud NUEVA (trigger, misma transacción que el guardado).
//  * dispatchPush() reclama los eventos vencidos y los envía a los dispositivos de personas con acceso vigente.
//  * Un fallo del envío nunca toca la cotización o solicitud: el evento queda pendiente y se reintenta con espera creciente.
//  * El aviso es genérico: ningún nombre, teléfono ni patente sale hacia la pantalla bloqueada.

export const MAX_ATTEMPTS = 6;
const TTL_SECONDS = 6 * 60 * 60; // un aviso que no se pudo entregar en 6 h ya no sirve
const CONCURRENCY = 5;

export type PushPayload = { title: string; body: string; url: string; tag: string };
export type PushTarget = { subscription_id: string; endpoint: string; p256dh: string; auth: string };
export type SendResult = { ok: true } | { ok: false; status: number; gone: boolean };
export type Sender = (target: PushTarget, payload: PushPayload) => Promise<SendResult>;

const TEXT = {
  quote: { title: "nueva cotizacion, aweonao", body: "Toca para verla." },
  appointment: { title: "Nueva solicitud de servicio en H&O", body: "Toca para verla." },
  test: { title: "Prueba de avisos de H&O", body: "Si ves esto, las notificaciones funcionan en este dispositivo." },
} as const;

export const payloadFor = (kind: keyof typeof TEXT, url: string, tag: string): PushPayload => ({ ...TEXT[kind], url, tag });

let configured: boolean | null = null;
export function pushConfigured(): boolean {
  if (configured !== null) return configured;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (configured = false);
  try {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:contacto@homotors.cl", pub, priv);
    configured = true;
  } catch (e) {
    logError("push vapid", e);
    configured = false;
  }
  return configured;
}
export const vapidPublicKey = () => (pushConfigured() ? (process.env.VAPID_PUBLIC_KEY as string) : null);

/** Envío real con la librería web-push. 404/410 = suscripción caducada; 429/5xx/red = reintentable. */
export const webPushSender: Sender = async (t, payload) => {
  try {
    await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, JSON.stringify(payload), {
      TTL: TTL_SECONDS,
      urgency: "high",
      topic: payload.tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined,
    });
    return { ok: true };
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode ?? 0;
    return { ok: false, status, gone: status === 404 || status === 410 };
  }
};

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(n, queue.length) }, async () => {
    for (let x = queue.shift(); x !== undefined; x = queue.shift()) await fn(x);
  }));
}

export type DispatchSummary = { events: number; sent: number; removed: number; retry: number; failed: number };

/** Procesa los eventos pendientes que ya toca intentar. Seguro de llamar varias veces y en paralelo. */
export async function dispatchPush(db: ServiceClient, send: Sender = webPushSender, limit = 10): Promise<DispatchSummary> {
  const out: DispatchSummary = { events: 0, sent: 0, removed: 0, retry: 0, failed: 0 };
  if (send === webPushSender && !pushConfigured()) return out; // sin claves VAPID los eventos esperan
  try {
    const { data: events, error } = await db.rpc("claim_push_events", { p_limit: limit, p_lease_seconds: 90 });
    if (error) throw error;
    for (const ev of (events ?? []) as { id: string; url: string }[]) {
      out.events++;
      try {
        const { data: targets, error: te } = await db.rpc("push_event_targets", { p_event_id: ev.id });
        if (te) throw te;
        const payload = payloadFor(ev.url.startsWith("/admin/solicitud/") ? "appointment" : "quote", ev.url, ev.id);
        await pool((targets ?? []) as PushTarget[], CONCURRENCY, async (t) => {
          const r = await send(t, payload);
          if (r.ok) {
            out.sent++;
            await db.rpc("push_record_delivery", { p_event_id: ev.id, p_subscription_id: t.subscription_id, p_ok: true, p_http: 201 });
          } else if (r.gone) {
            out.removed++; // caducada: se elimina el dispositivo (sus entregas se van en cascada)
            await db.from("push_subscriptions").delete().eq("id", t.subscription_id);
          } else {
            out.retry++;
            await db.rpc("push_record_delivery", { p_event_id: ev.id, p_subscription_id: t.subscription_id, p_ok: false, p_http: r.status });
          }
        });
        const { data: st } = await db.rpc("push_finish_event", { p_event_id: ev.id, p_max_attempts: MAX_ATTEMPTS });
        if (st === "failed") out.failed++;
      } catch (e) {
        logError("push event", e); // el evento sigue reclamado hasta que venza su arrendamiento y se reintenta
      }
    }
  } catch (e) {
    logError("push dispatch", e);
  }
  return out;
}

/** Aviso de prueba a los dispositivos de UNA persona (botón "Probar"). No pasa por la bandeja de eventos. */
export async function sendTestPush(db: ServiceClient, userId: string, send: Sender = webPushSender): Promise<{ sent: number; removed: number; failed: number }> {
  const res = { sent: 0, removed: 0, failed: 0 };
  if (send === webPushSender && !pushConfigured()) return res;
  const { data, error } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  if (error) {
    logError("push test", error);
    return res;
  }
  const tag = crypto.randomUUID().replace(/-/g, "");
  await pool(data ?? [], CONCURRENCY, async (s) => {
    const r = await send({ subscription_id: s.id, endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, payloadFor("test", "/admin", tag));
    if (r.ok) res.sent++;
    else if (r.gone) {
      res.removed++;
      await db.from("push_subscriptions").delete().eq("id", s.id);
    } else res.failed++;
  });
  return res;
}
