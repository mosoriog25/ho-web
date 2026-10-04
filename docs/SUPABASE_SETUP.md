# Pasos para activar Supabase (los hace el Founder, a mano, en la interfaz de Supabase)

**Estado (2026-10-04):** el proyecto **H&O Motors** ya existe en Supabase pero está **vacío**: no se ha ejecutado ninguna migración ni configurado Storage/Auth. La web funciona en modo `demo` sin nada de esto.

Las etiquetas de menú de Supabase cambian de vez en cuando; si algo no se llama igual, busca el equivalente más cercano.
Nunca pegues claves en el chat ni en archivos de git. Las claves solo van en `.env.local` (ignorado por git) y en las variables de entorno de Netlify.

## 1. SQL: crear las tablas
1. Abre el proyecto **H&O Motors** → menú izquierdo **SQL Editor** → **New query**.
2. Abre `supabase/migrations/0001_ho_core.sql` en tu editor, copia TODO el contenido, pégalo y pulsa **Run**. Debe terminar con "Success. No rows returned". Ejecútalo **una sola vez**.
   - Si da error, no queda nada a medias (va dentro de una transacción). Copia el mensaje de error (no contiene secretos) y pásaselo a Claude.
3. **New query** de nuevo → pega `supabase/migrations/0002_storage.sql` → **Run**. Crea el bucket privado `quote-photos` y la política de lectura para personal.
4. Verifica en **Table Editor**: deben aparecer 11 tablas (`staff`, `customers`, `vehicles`, `availability_rules`, `settings`, `time_blocks`, `appointments`, `quotes`, `quote_photos`, `vehicle_service_history`, `tracking_links`) y cada una debe decir **RLS enabled**. No debe haber ningún aviso "RLS disabled".

## 2. Storage: comprobar el bucket
1. Menú **Storage** → debe existir el bucket `quote-photos`.
2. Debe figurar como **Private** (sin la etiqueta "Public"). Si estuviera público, ábrelo → editar → desmarcar "Public bucket".
3. No hace falta subir nada ni crear más políticas.

## 3. Authentication
1. **Authentication** → **Sign In / Providers** (en versiones antiguas: Providers) → **Email** debe estar habilitado. Deja habilitado el inicio sin contraseña (magic link / OTP). No hace falta ningún proveedor social.
2. En esa misma sección de ajustes de acceso, **desactiva "Allow new users to sign up"** (registro abierto apagado). Así nadie puede crearse una cuenta; solo entran quienes tú inviten.
3. **Authentication** → **URL Configuration**:
   - **Site URL:** `http://localhost:3000` por ahora (se cambia por la URL real de Netlify al activar `live`).
   - **Redirect URLs:** añade `http://localhost:3000/**`. La URL de Netlify se añade más tarde.
4. **Authentication** → **Users** → **Invite user** (o "Add user") para Diego y para Cristóbal, con sus correos reales (**pendientes de confirmar**). Con el registro cerrado, la invitación igual funciona.
5. Cuando los usuarios existan, vuelve a **SQL Editor** y ejecuta esto (cambia los correos y nombres; no contiene secretos):

```sql
insert into public.staff (user_id, email, display_name)
select id, email, 'Diego'     from auth.users where email = 'CORREO_DE_DIEGO';
insert into public.staff (user_id, email, display_name)
select id, email, 'Cristóbal' from auth.users where email = 'CORREO_DE_CRISTOBAL';
```
   Verifica con `select email, display_name from public.staff;` (deben salir 2 filas). Quien no esté en `staff` no ve nada del Admin aunque tenga cuenta.
6. Aviso: el correo integrado de Supabase tiene un límite bajo de envíos por hora (sirve para pruebas). Para uso real conviene configurar un SMTP propio más adelante (**Authentication** → SMTP Settings).

## 4. Dónde están las claves (solo copiar a lugares privados)
- **URL del proyecto y claves:** **Project Settings** (engranaje) → **API Keys** (y **Data API** para la URL del proyecto).
  - Clave **publishable** (`sb_publishable_...`), o en la pestaña "Legacy API keys" la **anon**.
  - Clave **secret** (`sb_secret_...`), o en "Legacy" la **service_role**. **Esta es la que nunca puede salir del servidor.**
- Cópialas directo desde esa pantalla a `.env.local` (cuando Claude te lo indique en Fase G). No las pegues en el chat.

## 5. Variables de entorno

| Variable | Tipo | Dónde va | Valor |
|---|---|---|---|
| `NEXT_PUBLIC_HO_MODE` | **Pública** (viaja al navegador) | `.env.local` y Netlify | `off` / `demo` / `live`. En producción `off` hasta que todo esté probado. |
| `NEXT_PUBLIC_SUPABASE_URL` | **Pública** | `.env.local` y Netlify | URL del proyecto (`https://xxxx.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Pública**, segura para el navegador porque RLS la limita | `.env.local` y Netlify | Clave publishable (o anon) |
| `SUPABASE_SERVICE_ROLE_KEY` | **SECRETA, solo servidor.** Se salta RLS. Jamás con prefijo `NEXT_PUBLIC_`, jamás en git ni en el chat | `.env.local` y Netlify (marcada como secret) | Clave secret (o service_role) |

Si la clave secreta se filtra por error: **Project Settings** → **API Keys** → rotarla, y actualizar Netlify.

## 6. Más adelante (no ahora)
- Cargar las reglas reales de agenda (días, horarios, bloques) en `availability_rules` y `settings` cuando H&O las confirme. Hasta entonces, sin filas = agenda cerrada.
- Añadir la URL de Netlify en Site URL y Redirect URLs, y cambiar `NEXT_PUBLIC_HO_MODE=live` en Netlify solo cuando todo esté probado.

## 7. Correo de acceso a H&O Admin (G1)
**Hoy se entra con enlace (magic link)** y funciona con la plantilla por defecto de Supabase. No hace falta cambiar nada. Para que el enlace funcione hay que abrirlo en el mismo navegador donde se pidió.

### Límites del correo integrado de Supabase (importante)
- 2 correos por hora para todo el proyecto (cuentan también las invitaciones), solo a miembros de la organización, y 1 enlace por minuto por usuario. Superarlo da HTTP 429 en `/auth/v1/otp`.
- No sirve para producción. Antes de incorporar a Diego y Cristóbal: **Authentication → SMTP Settings** con un proveedor de correo propio (el tope inicial pasa a 30 por hora, ajustable en Rate Limits). Pendiente: elegir proveedor y remitente (idealmente de homotors.cl).

### Opcional: código de 6 dígitos (más confiable que el enlace)
Requiere poder editar **Authentication → Email Templates → Magic link** (el Founder no pudo hacerlo en G1). Si se logra:
- **Subject:** `Tu código para entrar a H&O Admin`
- **Message body (HTML):**

```html
<h2>H&amp;O Admin</h2>
<p>Tu código para entrar es:</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
<p>Escríbelo en la pantalla de H&amp;O Admin. Se usa una sola vez y vence pronto.</p>
<p>Si abriste este correo en el mismo equipo donde estás entrando, también puedes <a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email">entrar con este enlace</a>.</p>
<p>Si no pediste este correo, ignóralo.</p>
```
- Verificar en **Authentication → Sign In / Providers → Email** que **Email OTP Length** sea **6**.
- Luego cambiar `AUTH_METHOD` a `"code"` en `src/components/admin/AdminGate.tsx`.
- Los correos que "abren" los enlaces por adelantado (antivirus, algunos proveedores) los gastan; por eso el código es más confiable que el enlace.

## 8. G2: reservas reales (migración 0003 y reglas TEST)
Ejecutar en SQL Editor, en este orden, después de `0001` y `0002`:
1. `supabase/migrations/0003_create_appointment.sql`: función que guarda cliente + vehículo + cita en una transacción (solo la service role puede ejecutarla).
2. `supabase/test-data/g2_test_availability.sql`: reglas de agenda **TEST, no confirmadas por H&O** (lunes a viernes 09:00–18:00, bloques de 60 min, capacidad 1, mínimo 24 h, horizonte 30 días). Se reemplazan por las reales cuando H&O las confirme.

Variable nueva (solo servidor): `SUPABASE_SERVICE_ROLE_KEY`. En Supabase: **Project Settings → API Keys → Secret keys** (`sb_secret_...`). Va en `.env.local` y **nunca** en una variable `NEXT_PUBLIC_*`, en git ni en el chat. No va en Netlify hasta que se autorice un branch deploy LIVE.

## 9. G4: cotizaciones con fotos (migración 0004)
En SQL Editor, después de 0001 a 0003: ejecutar `supabase/migrations/0004_create_quote.sql` (función `create_quote_request`, solo la service role puede ejecutarla). El bucket privado `quote-photos` y su política de lectura para el staff ya los creó `0002_storage.sql`; comprobar en **Storage** que siga **Private**. No hay variables nuevas.

## 10. G5.1: límite de frecuencia (migración 0005)
Ejecutar en SQL Editor `supabase/migrations/0005_rate_limits.sql` (tabla `rate_limits` y funciones `rate_limit_hit` / `rate_limit_purge`, solo para la service role). Variable nueva, solo servidor y secreta: `RATE_LIMIT_SALT` (`openssl rand -hex 32`), en `.env.local` y, con otro valor, en Netlify. Nunca con prefijo `NEXT_PUBLIC_`.

## 11. G5.2: limpieza programada (sin SQL nuevo)
Variable nueva, solo servidor y secreta: `CRON_SECRET` (`openssl rand -hex 32`), en `.env.local` y, con otro valor, en Netlify (Site configuration > Environment variables, marcada como secreta). Opcional en Netlify: `CLEANUP_BASE_URL` (solo si la variable `URL` de Netlify no apunta al sitio principal). La función programada solo corre en deploys de producción. El procedimiento de limpieza de datos TEST está en `scripts/ops/README.md` y NO se ejecuta solo.
