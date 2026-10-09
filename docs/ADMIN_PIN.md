# Acceso a H&O Admin con PIN personal (8 dígitos)

Reemplaza el enlace por correo. Cada persona del personal (`public.staff`) tiene SU PIN; el PIN identifica a la persona, así que no se pide nombre ni correo.

## Cómo funciona
1. `/admin` sin sesión muestra el campo "PIN de 8 dígitos" (`src/components/admin/AdminGate.tsx`).
2. `POST /api/admin/login` (`src/app/api/admin/login/route.ts`) cuenta el intento (límite persistente en la base), compara el PIN con los hashes activos en el servidor y,
   si coincide con exactamente una persona, pide a Supabase Auth un token de un solo uso para ESA persona (`auth.admin.generateLink`, no se envía correo) y lo canjea
   con `verifyOtp`. El resultado es una sesión real de Supabase (cookies); desde ahí todo pasa por `staff` y RLS igual que antes. No se fabrican JWT.
3. La service role solo se usa en el servidor, después de verificar el PIN, para pedir ese token. Nunca llega al navegador.

## Seguridad
- **PIN solo como hash** (`staff_pins.pin_hash`, scrypt N=16384 con sal propia por persona). Nunca en texto plano, ni en el repositorio, ni en logs, ni en variables `NEXT_PUBLIC_`.
- **RLS activado y sin políticas** en `staff_pins`, sin permisos para `anon`/`authenticated`: ni una sesión de staff puede leerla.
- **Intentos (persistentes, atómicos):** por IP 6 cada 10 min y 30 al día; tope global de 60 por hora (impide adivinar repartiendo IP). Cada intento se cuenta ANTES de comprobar el PIN, por lo que las ráfagas
  simultáneas no superan el tope. Si el límite no se puede contar (sin IP confiable, sin `RATE_LIMIT_SALT`, base caída) NO se prueba ningún PIN (503).
  Consecuencia asumida: alguien con muchas IP podría agotar el tope global y bloquear NUEVOS accesos por una hora; las sesiones abiertas no se afectan.
- **Respuesta única:** PIN incorrecto, revocado o sin permiso devuelven el mismo 401; siempre se hace el trabajo completo del hash.
- **Endpoint:** exige `Origin` del propio sitio y descarta `Sec-Fetch-Site` de otro sitio; JSON de máx. 8 KB; `Cache-Control: no-store`.
- **Cookies:** `Secure` en producción y `SameSite=Lax`. No son `HttpOnly` porque el Admin lee los datos desde el navegador con la sesión del staff (RLS); es el diseño existente.
- **Sesión persistente:** la sesión de Supabase se renueva sola; sigue abierta hasta cerrar sesión o revocar.
- PIN débiles (secuencias, repetidos, pocos dígitos distintos) los rechaza `staff-pin.mts`; no puede haber dos personas con el mismo PIN.

## Puesta en marcha (una vez; manual)
1. En el SQL Editor de Supabase ejecutar `supabase/migrations/0007_staff_pin.sql` (después de 0001 a 0006). Es idempotente y reversible (ver su cabecera).
2. En Vercel (proyecto ho-web, Production) deben estar `RATE_LIMIT_SALT`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `NEXT_PUBLIC_HO_MODE=live` (ya existen por la migración).
3. En Supabase Auth debe seguir habilitado el proveedor Email (el servidor lo usa internamente para el token; no se envían correos).
4. Crear los PIN (abajo), con las variables de producción en `.env.local` (nunca a git).

## Crear, entregar, cambiar y revocar PIN
Comando base: `node --env-file=.env.local ./node_modules/tsx/dist/cli.mjs scripts/ops/staff-pin.mts <orden>` (o `bun --env-file=.env.local scripts/ops/staff-pin.mts <orden>`).

| Qué | Orden | Notas |
|---|---|---|
| Ver estado | `status` | Quién tiene PIN activo/revocado (no muestra PIN) |
| Crear o cambiar | `set diego@correo.cl` | Genera un PIN aleatorio y lo muestra UNA vez. Cierra las sesiones abiertas de esa persona (`--keep-sessions` para no hacerlo) |
| Que la persona elija el suyo | `set diego@correo.cl --prompt` | Lo escribe ella, oculto, en la terminal |
| Revocar | `revoke diego@correo.cl` | Su PIN deja de servir y se cierran sus sesiones. Las demás personas no se afectan |

**Entrega:** en persona o por un canal privado, solo a esa persona; luego borrar el mensaje. No pegar PIN en chats de grupo, tickets ni el repositorio. Si se pierde, se genera otro (`set`).
**Quitar a alguien definitivamente:** revocar el PIN y borrar su fila de `staff`.

## Pruebas
`bun --tsconfig-override scripts/qa/tsconfig.json scripts/qa/run.mts pin` (o `npm run qa -- pin`): hash, migración 0007, aislamiento por persona, revocación y límites con concurrencia, contra un Postgres local (PGlite).
