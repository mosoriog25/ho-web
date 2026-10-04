# Pasos para activar Supabase (los hace el Founder)

Nada de esto está hecho todavía. La web funciona en modo `demo` sin ellos.

1. Crear un proyecto en supabase.com (región cercana a Chile, por ejemplo São Paulo). Anotar quién es el dueño de la cuenta.
2. En SQL Editor, ejecutar `supabase/migrations/0001_ho_core.sql` (revisar antes: aún no se ha probado contra un proyecto real).
3. Storage: crear el bucket **privado** `quote-photos` y la política de lectura para personal (está comentada al final del SQL).
4. Authentication: habilitar "Email" con enlace mágico (OTP). Desactivar registro abierto. Crear los usuarios de Diego y Cristóbal con sus correos (**pendientes**) e insertarlos en la tabla `staff`.
5. Netlify, Site configuration, Environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (secreta, solo servidor, nunca con prefijo `NEXT_PUBLIC_`)
   - `ADMIN_ALLOWED_EMAILS` (lista separada por comas)
   - `NEXT_PUBLIC_HO_MODE=live` (solo cuando todo lo anterior esté probado)
6. Cargar las reglas reales de agenda (días, horarios, bloques) en `availability_rules` y `settings` cuando H&O las confirme.

Nunca se suben claves a git. `.env.example` solo lista los nombres.
