# H&O Motors: HANDOFF (leer primero en cada chat nuevo)

Última actualización: 2026-10-04, al cerrar la etapa G1. Mantener este archivo al día al cerrar cada tarea.

## Reglas de trabajo
- Rama: **`v1-operativa`**. No tocar `main` (línea base de producción `4fe9f73`), **no tocar `netlify.toml`**, no hacer push, merge ni deploy sin orden explícita del Founder.
- Leer antes de programar: `AGENTS.md`/`CLAUDE.md` (este Next.js 16 tiene cambios: `middleware` ahora es `proxy`; leer `node_modules/next/dist/docs/` antes de escribir código), `docs/ARCHITECTURE.md`, `docs/SUPABASE_SETUP.md`.
- Nunca escribir secretos en archivos versionados ni pedirlos en el chat. Solo `.env.local` (ignorado por git) y variables de Netlify. No leer ni imprimir valores de `.env.local` (comprobar solo nombre y largo).
- No ejecutar nada remoto en Supabase (SQL, configuración, envío de correos de Auth); el Founder lo hace a mano. No hacer solicitudes OTP/magic link de prueba por cuenta propia: el correo integrado de Supabase tiene un tope bajo.
- `NEXT_PUBLIC_HO_MODE=live` jamás en el contexto de producción de Netlify sin autorización explícita. `off` es el valor por defecto seguro.
- Idioma del producto y del Founder: español de Chile.

## Plan de la Fase G (integración live con Supabase), por etapas con revisión entre cada una
| Etapa | Contenido | Estado |
|---|---|---|
| **G1** | Clientes Supabase, variables, Auth del Admin (magic link), puerta `staff` | **TERMINADA y probada** (ver abajo) |
| G2 | Disponibilidad y reservas LIVE (`/api/*` + service role), reglas TEST de agenda | Pendiente de aprobación |
| G3 | Admin LIVE (Hoy, Agenda, Clientes, acciones) | Pendiente |
| G4 | Cotizaciones + fotos en Storage `quote-photos` | Pendiente |
| G5 | Hardening, rate limiting, QA end-to-end, `netlify build` | Pendiente |

## Estado verificado (2026-10-04)
- Rama `v1-operativa`: Fases A a F + auditoría SQL (`563a9ee`) + G1 (último commit de la rama). `origin` solo tiene `main`; la rama no está subida.
- **Verificaciones de cierre de G1:** `npm run lint` OK, `npx tsc --noEmit` OK, `npm run build` OK en `off`, `demo` y `live`.
- `AGENTS.md` y `CLAUDE.md` siguen sin commitear (decisión del Founder; los regenera `next dev`).
- Si el build falla con "Failed to open database" o `tsc` ve duplicados tipo `routes.d 5.ts` dentro de `.next/`: borrar `.next` (regenerable). Probable causa: la carpeta Documentos está sincronizada con iCloud y crea copias en conflicto.
- Con `next dev` corriendo se puede hacer `next build` en paralelo (Next 16 separa `.next/dev`).

## G1: lo que existe
- **Modos** (`src/config/booking.ts`): `off` (default), `demo` (localStorage), `live`. `bookingEnabled` (web pública) = solo `demo` hasta G2. `adminEnabled` = `demo` o `live`.
- **Supabase** (`src/lib/supabase/`): `env.ts` (variables públicas), `client.ts` (navegador, anon), `server.ts` (servidor con cookies, respeta RLS), `proxy.ts` (refresca la sesión). **No existe todavía el cliente con service role** (se crea en G2, solo servidor).
- **`src/proxy.ts`:** solo en `live`, solo `/admin/*` y `/auth/*`. Refresca la sesión y agrega `Cache-Control: private, no-store` y `X-Robots-Tag: noindex, nofollow`. No autoriza nada (a propósito).
- **Autorización** (`src/lib/auth/staff.ts`, `getAdminAccess()`): `getUser()` valida el token contra Auth y luego se consulta `public.staff` (RLS `staff_self`). Estados: `anon` (login), `denied` (Acceso denegado), `staff`, `error` (config o sin conexión; nunca concede acceso). **`public.staff` es la única fuente de autorización**; `ADMIN_ALLOWED_EMAILS` se eliminó.
- **`src/app/admin/layout.tsx`** (live): `await connection()` (nunca prerenderiza el acceso); si no es staff, renderiza `AdminGate` y NINGUNA pantalla del Admin. Los datos del Admin igual irán protegidos por RLS (la puerta del layout no es la única barrera).
- **Login** (`src/components/admin/AdminGate.tsx`): aparece en cualquier ruta `/admin` sin sesión (no hay `/admin/login`). `AUTH_METHOD = "link"`: llega un enlace por correo (`signInWithOtp`, `shouldCreateUser: false`; respuesta idéntica exista o no el correo). Cambiar a `"code"` activa el código de 6 dígitos, que requiere `{{ .Token }}` en la plantilla "Magic link" de Supabase (hoy el Founder no pudo editarla; ver SETUP sección 7).
- **Callback** (`src/app/auth/callback/route.ts`): acepta `?code=` (PKCE, solo en el mismo navegador que pidió el enlace) y `?token_hash=&type=email`. Solo redirige a `/admin` (sin redirección abierta). En modo distinto de `live` responde 404.
- **Logout:** `LogoutButton` (menú de opciones en móvil; barra lateral en escritorio).
- **Admin LIVE hoy:** muestra el nombre de `staff.display_name` (sin selector Diego/Cristóbal; demo lo conserva). Los datos aparecen vacíos y las acciones están bloqueadas (`adminApi` lanza "no conectado"); nunca lee `localStorage` en live. Un aviso temporal dice "Las reservas y cotizaciones reales se conectan en la siguiente etapa": **retirar en G3**.

### Pruebas de G1 (manuales, 2026-10-04, por el Founder, en localhost)
PASS: login con Magic Link; usuario en `staff` entra; sesión persiste al recargar; `/admin/agenda` directo con sesión; logout; tras logout `/admin/agenda` vuelve a exigir login.
PASS (verificadas por Claude): `noindex` en `/admin`, `/admin/agenda`, `/admin/cotizaciones/x`, `/admin/solicitud/x` (encabezado `X-Robots-Tag`, meta robots, `robots.txt` con `Disallow: /admin`, fuera del sitemap); sin sesión no se renderiza ningún dato ni menú del Admin; `/auth/callback` sin parámetros redirige a `/admin?acceso=enlace`; la landing sigue indexable. **Bundle:** ni `.next/static` ni `.next/server` contienen claves reales; solo texto de la librería de Supabase que menciona `service_role` / `sb_secret_`; la única clave incrustada es la publishable; no hay JWT con rol `service_role`.
PENDIENTE de probar: "Acceso denegado" con un usuario que exista en Auth pero no en `staff` (el Founder lo invitará; no se hizo todavía). Código de 6 dígitos (requiere plantilla). Rate limit y desde otro navegador/dispositivo.

### Incidente de correo en G1 (aprendizajes)
- Se llegó a HTTP 429 en `/auth/v1/otp`. El correo integrado de Supabase permite **2 correos por hora para todo el proyecto** (incluye invitaciones), solo a **miembros de la organización**, y 1 enlace por minuto por usuario. No sirve para producción.
- **Antes de entregar a Diego y Cristóbal hay que configurar un SMTP propio** (Authentication → SMTP Settings; luego el tope inicial es 30 por hora, ajustable). Requiere decidir proveedor y remitente (idealmente del dominio homotors.cl). Decisión del Founder, pendiente.
- El mensaje del 429 ya no promete "un minuto".

## Supabase
- Proyecto **"H&O Motors"**: `0001_ho_core.sql` y `0002_storage.sql` **ejecutadas con éxito** por el Founder. Email Auth habilitado, "Allow new users to sign up" y anonymous sign-ins deshabilitados, Site URL de Netlify (`incomparable-yeot-4a4df6.netlify.app`) y Redirect URLs de Netlify y localhost con comodín `/**`.
- Existe al menos un usuario de prueba en `auth.users` y en `public.staff`. **Diego y Cristóbal NO están incorporados** hasta que el Founder valide todo.
- Las tablas están sin datos de negocio. `availability_rules` y `settings` vacías: la agenda LIVE estaría cerrada hasta cargarlas (G2).
- Pasos del Founder: `docs/SUPABASE_SETUP.md`.

### Auditoría de `0001_ho_core.sql` (qué se corrigió)
Seguridad: `anon` sin permisos; políticas solo `to authenticated` + `is_staff()`; `is_staff()` sin acceso de anon; `staff` de solo lectura por API. Doble reserva: índice único parcial + `capacity` fijada en 1 + trigger que impide reservar en horas/días bloqueados. Bloqueos: dos índices únicos parciales. Clientes: `phone` solo dígitos y único. Cotizaciones: marca/modelo/patente en la propia cotización. Fotos: trigger con bloqueo de fila (máx. 4), `storage_path` validado y único. Tracking: `token_hash` SHA-256 hex. Además: límites de largo, CHECK de email, índices en claves foráneas, `work_done`/`km` en `appointments`, `search_path` fijo, migración transaccional.
Límites conocidos (no se resuelven en SQL): el índice único solo detecta mismo `slot_time` exacto; que la hora sea válida según reglas y anticipación lo valida el servidor. No hay registro de auditoría de cambios de estado. Un cliente no se puede borrar mientras tenga citas/cotizaciones. Una patente pertenece a un solo cliente (`unique(plate)`).

## Decisiones del Founder (vigentes)
- G1 con Magic Link; OTP de 6 dígitos queda preparado (`AUTH_METHOD`) pero depende de poder editar la plantilla de Supabase.
- Agenda TEST para G2 (aprobada): lunes a viernes 09:00–18:00, bloques de 60 min, capacidad 1, mínimo 24 h, horizonte 30 días. Debe quedar **explícitamente marcada como TEST / no confirmada por H&O** y nunca mostrarse como horario comercial. Se carga por SQL que ejecuta el Founder.
- Se usa el proyecto H&O Motors actual también para pruebas. **Antes de entregar a Diego y Cristóbal** hay que preparar y revisar un SQL de limpieza de todos los datos TEST (el Founder lo ejecuta; no se ejecuta automáticamente).
- Probar LIVE primero solo en localhost. Después, un branch deploy de `v1-operativa` con variables LIVE únicamente para ese contexto (requiere autorizar un push). Nunca LIVE en producción sin autorización.
- Historial del vehículo: se deriva de `appointments` (`work_done`, `km`); `vehicle_service_history` queda para recordatorios futuros.

## Falta (orden recomendado)
1. **Founder (antes o durante G2):** probar "Acceso denegado" con un segundo usuario fuera de `staff`; decidir SMTP propio; ejecutar el SQL de reglas TEST cuando Claude lo entregue.
2. **G2:** `SUPABASE_SERVICE_ROLE_KEY` (solo servidor) y cliente service role; `/api/*` con validación compartida (`src/lib/validation.ts`), honeypot y límites; `getPublicApi()` live (cliente HTTP); disponibilidad con `computeAvailability` (reglas desde `availability_rules`/`settings`, una ventana por día); reserva con control de doble reserva (índice único, error 23505 → `slot_taken`); habilitar la web pública en `live`.
3. **G3** Admin LIVE · **G4** cotizaciones y fotos (URL firmada de subida; el Admin firma lecturas) · **G5** rate limiting (probable migración `0003` con límites por teléfono/IP hasheada), QA, `netlify build`.
4. Datos reales pendientes de H&O: horarios y reglas de agenda reales, correos de Diego y Cristóbal, dirección, horario público, email.
5. Después: notificaciones por email/push, tracking por enlace privado, WhatsApp Business Platform (opcional, con costo).

## Variables
Públicas (browser-safe): `NEXT_PUBLIC_HO_MODE`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (clave publishable/anon). Hoy en `.env.local` (ignorado por git): las tres.
Secreta/solo servidor: `SUPABASE_SERVICE_ROLE_KEY` (clave secret; se necesita desde G2; jamás con prefijo `NEXT_PUBLIC_`).
Nombres en `.env.example`; valores nunca en git.
