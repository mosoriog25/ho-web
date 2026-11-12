"use client";

import { useAdminData } from "@/lib/data/use-admin";
import type { StaffRole } from "@/lib/data/types";

/** Id de quien usa el Admin (live: usuario de la sesión; demo: Diego o Cristóbal), o null si aún no se sabe. */
export function useMe(): string | null {
  return useAdminData().me?.id ?? null;
}
export function useRole(): StaffRole {
  return useAdminData().me?.role ?? "worker";
}
