"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { X } from "@phosphor-icons/react";
import { rememberAdminEmail } from "@/lib/admin-memory";

export type AdminUser = string; // demo: "Diego" | "Cristóbal"; live: staff.display_name
/** Solo en modo live: persona con sesión (viene de public.staff). */
export type StaffSession = { name: string; email: string };
type ToastAction = { label: string; onClick?: () => void; href?: string };
type Ctx = {
  user: AdminUser;
  staff: StaffSession | null; // null en demo
  setUser: (u: AdminUser) => void;
  toast: (message: string, actions?: ToastAction[]) => void;
};

const AdminCtx = createContext<Ctx | null>(null);
export const useAdmin = () => {
  const c = useContext(AdminCtx);
  if (!c) throw new Error("useAdmin fuera de AdminProvider");
  return c;
};

// DEMO: quién está usando el Admin se guarda en este navegador. En producción lo da la sesión real.
const USER_KEY = "ho-demo-user";
const subscribeUser = (cb: () => void) => {
  window.addEventListener("ho-user-change", cb);
  return () => window.removeEventListener("ho-user-change", cb);
};
const getUser = () => {
  try {
    return window.localStorage.getItem(USER_KEY) ?? "Diego";
  } catch {
    return "Diego";
  }
};

export default function AdminProvider({ children, staff = null }: { children: React.ReactNode; staff?: StaffSession | null }) {
  const raw = useSyncExternalStore(subscribeUser, getUser, () => "Diego");
  const user: AdminUser = staff ? staff.name : raw === "Cristóbal" ? "Cristóbal" : "Diego"; // live: el nombre sale de la sesión, no de este navegador
  const setUser = useCallback((u: AdminUser) => {
    try {
      window.localStorage.setItem(USER_KEY, u);
    } catch {
      /* ignorar */
    }
    window.dispatchEvent(new Event("ho-user-change"));
  }, []);

  // Solo se recuerda el correo de alguien que YA está validado como personal (así no se guardan errores de tipeo ni cuentas sin acceso).
  const staffEmail = staff?.email;
  useEffect(() => {
    if (staffEmail) rememberAdminEmail(staffEmail);
  }, [staffEmail]);

  const [t, setT] = useState<{ id: number; message: string; actions: ToastAction[] } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const lastSaveError = useRef(0);
  const show = useCallback((message: string, actions: ToastAction[] = []) => {
    window.clearTimeout(timer.current);
    setT({ id: Date.now(), message, actions });
    timer.current = window.setTimeout(() => setT(null), 8000); // tiempo de sobra para leer y deshacer
  }, []);
  // Si el cambio no se pudo guardar, no se muestra el aviso de "listo" que viene justo después.
  const toast = useCallback(
    (message: string, actions: ToastAction[] = []) => {
      if (Date.now() - lastSaveError.current < 1000) return;
      show(message, actions);
    },
    [show],
  );

  useEffect(() => {
    const onErr = () => {
      lastSaveError.current = Date.now();
      show("No se pudo guardar el cambio en este navegador. Borra los datos de prueba y vuelve a intentar.");
    };
    window.addEventListener("ho-demo-save-error", onErr);
    return () => window.removeEventListener("ho-demo-save-error", onErr);
  }, [show]);

  const value = useMemo(() => ({ user, staff, setUser, toast }), [user, staff, setUser, toast]);

  return (
    <AdminCtx.Provider value={value}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4 lg:bottom-6">
        {t && (
          <div key={t.id} className="admin-in on-dark pointer-events-auto w-full max-w-md rounded-xl bg-carbon p-3 pl-4 text-white shadow-2xl shadow-black/40">
            <div className="flex items-center justify-between gap-2">
              <p className="text-lg font-bold">{t.message}</p>
              <button type="button" aria-label="Cerrar aviso" onClick={() => setT(null)} className="press -mr-1 inline-flex size-12 shrink-0 items-center justify-center rounded-lg text-steel hover:text-white"><X size={20} /></button>
            </div>
            {t.actions.length > 0 && (
              <div className="-ml-2 flex flex-wrap gap-1">
                {t.actions.map((a) =>
                  a.href ? (
                    <a key={a.label} href={a.href} target="_blank" rel="noopener noreferrer" onClick={() => setT(null)} className="press inline-flex min-h-12 items-center rounded-md px-3 text-base font-bold text-orange hover:bg-white/10">{a.label === "Avisar" ? "Avisar por WhatsApp" : a.label}</a>
                  ) : (
                    <button key={a.label} type="button" onClick={() => { a.onClick?.(); setT(null); }} className="press inline-flex min-h-12 items-center rounded-md px-3 text-base font-bold text-orange hover:bg-white/10">{a.label}</button>
                  ),
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </AdminCtx.Provider>
  );
}
