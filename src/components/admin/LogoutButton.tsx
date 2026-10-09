"use client";

import { SignOut } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { clearPhotoUrls } from "@/lib/data/live-admin";
import { detachPushOnLogout } from "@/lib/push-client";

/** Cierra la sesión (solo modo live) y vuelve a la pantalla de acceso. */
export default function LogoutButton({ className }: { className: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className={className}
      onClick={async () => {
        setBusy(true);
        try {
          await detachPushOnLogout(); // este dispositivo deja de recibir avisos de la cuenta (antes de perder la sesión)
          // scope "local": cierra la sesión de ESTE dispositivo (la de otros equipos o de la app instalada sigue abierta).
          await createSupabaseBrowserClient().auth.signOut({ scope: "local" });
        } finally {
          clearPhotoUrls(); // las URLs firmadas no sobreviven a la sesión
          router.refresh();
          setBusy(false);
        }
      }}
    >
      <SignOut size={22} aria-hidden="true" /> {busy ? "Cerrando…" : "Cerrar sesión"}
    </button>
  );
}
