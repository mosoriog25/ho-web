// ============================================================================
// REGLAS DE AGENDA  --  VALORES DE DEMO, NO CONFIRMADOS POR H&O
// ============================================================================
// Todo lo de abajo es provisorio y SOLO lo usa el modo demo. En live las reglas salen de la base de datos
// (tablas availability_rules y settings); hoy contienen reglas TEST no confirmadas (supabase/test-data).
// Todo lo de abajo es provisorio para desarrollo y pruebas. Cuando H&O confirme
// sus reglas reales, se cambian SOLO estos valores (en producción vivirán en la
// tabla availability_rules y se editarán desde H&O Admin).
// Nunca mostrar estos horarios como "horario de atención" público.

export type HoMode = "off" | "demo" | "live";

/**
 * off  : el sistema de reservas está apagado; la web funciona como antes (WhatsApp/teléfono).
 * demo : datos locales en el navegador (localStorage), con aviso "DEMO". Solo para pruebas.
 * live : backend real (Supabase). G1: acceso a H&O Admin. G2: disponibilidad y solicitudes de hora reales (/agendar).
 *        G3: Admin con datos reales. G4: cotizaciones con fotos privadas.
 * Por seguridad, si no se define NEXT_PUBLIC_HO_MODE, producción queda en "off".
 */
const raw = process.env.NEXT_PUBLIC_HO_MODE;
export const hoMode: HoMode =
  raw === "demo" || raw === "live" || raw === "off" ? raw : process.env.NODE_ENV === "development" ? "demo" : "off";

/** Pedir hora en la web pública (/agendar). En live usa las rutas /api respaldadas por Supabase (G2). */
export const bookingEnabled = hoMode === "demo" || hoMode === "live";
/** Cotizar con fotos (/cotizar). En live (G4) las fotos viajan al bucket privado con URLs firmadas. */
export const quoteEnabled = hoMode === "demo" || hoMode === "live";
/** H&O Admin disponible (demo o live). */
export const adminEnabled = hoMode === "demo" || hoMode === "live";

export const bookingRules = {
  confirmedByBusiness: false,
  timezone: "America/Santiago",
  slotMinutes: 60,
  capacityPerSlot: 1, // vehículos por bloque
  minAdvanceHours: 24,
  horizonDays: 30,
  // 1 = lunes ... 7 = domingo. DEMO: lunes a viernes 09:00 a 18:00.
  weekly: {
    1: { open: "09:00", close: "18:00" },
    2: { open: "09:00", close: "18:00" },
    3: { open: "09:00", close: "18:00" },
    4: { open: "09:00", close: "18:00" },
    5: { open: "09:00", close: "18:00" },
  } as Record<number, { open: string; close: string } | undefined>,
};

export type BookingRules = typeof bookingRules;
