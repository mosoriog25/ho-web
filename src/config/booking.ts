// ============================================================================
// REGLAS DE AGENDA  --  VALORES DE DEMO, NO CONFIRMADOS POR H&O
// ============================================================================
// Todo lo de abajo es provisorio para desarrollo y pruebas. Cuando H&O confirme
// sus reglas reales, se cambian SOLO estos valores (en producción vivirán en la
// tabla availability_rules y se editarán desde H&O Admin).
// Nunca mostrar estos horarios como "horario de atención" público.

export type HoMode = "off" | "demo" | "live";

/**
 * off  : el sistema de reservas está apagado; la web funciona como antes (WhatsApp/teléfono).
 * demo : datos locales en el navegador (localStorage), con aviso "DEMO". Solo para pruebas.
 * live : backend real (Supabase). G1: solo el acceso (login) a H&O Admin; la web pública sigue como "off" hasta G2.
 * Por seguridad, si no se define NEXT_PUBLIC_HO_MODE, producción queda en "off".
 */
const raw = process.env.NEXT_PUBLIC_HO_MODE;
export const hoMode: HoMode =
  raw === "demo" || raw === "live" || raw === "off" ? raw : process.env.NODE_ENV === "development" ? "demo" : "off";

/** Web pública (agendar/cotizar). "live" se habilita en G2, cuando existan las rutas /api. */
export const bookingEnabled = hoMode === "demo";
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
