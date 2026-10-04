// Variables PÚBLICAS de Supabase (seguras para el navegador: RLS limita lo que puede hacer la clave anon).
// Deben leerse con el nombre completo para que Next las incruste en el navegador.
export function supabasePublicEnv(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && anonKey ? { url, anonKey } : null;
}
