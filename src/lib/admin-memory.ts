// Recuerda SOLO el último correo usado en H&O Admin, en este equipo (localStorage), para prellenar el acceso.
// Nunca se guardan tokens, claves ni nada secreto: la sesión vive en cookies de Supabase. Recordar el correo
// NO concede acceso: entrar sigue exigiendo un enlace válido enviado a ese correo y estar en public.staff.

const KEY = "ho-admin-last-email";
const EVENT = "ho-admin-email-change";

export function rememberAdminEmail(email: string) {
  const clean = email.trim().toLowerCase();
  if (!clean) return;
  try {
    if (window.localStorage.getItem(KEY) === clean) return;
    window.localStorage.setItem(KEY, clean);
    window.dispatchEvent(new Event(EVENT));
  } catch {
    /* sin almacenamiento: simplemente no se recuerda */
  }
}

export function getRememberedAdminEmail(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function subscribeRememberedAdminEmail(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
