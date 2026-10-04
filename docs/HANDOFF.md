# H&O Motors: HANDOFF (leer primero en cada chat nuevo)

Última actualización: 2026-10-04, al cerrar G5.1 (código y pruebas listos; pendiente de revisión y commit; G5.2 y G5.3 no iniciadas). Mantener este archivo al día al cerrar cada tarea.

## Reglas de trabajo
- Rama: **`v1-operativa`**. No tocar `main` (línea base de producción `4fe9f73`), **no tocar `netlify.toml`**, no hacer push, merge ni deploy sin orden explícita del Founder.
- Leer antes de programar: `AGENTS.md`/`CLAUDE.md` (este Next.js 16 tiene cambios: `middleware` ahora es `proxy`; leer `node_modules/next/dist/docs/` antes de escribir código), `docs/ARCHITECTURE.md`, `docs/SUPABASE_SETUP.md`.
- **Leer también `docs/DESIGN_STANDARD.md`: estándar PERMANENTE anti "vibe-coded"/anti AI-slop** (contenido real, imágenes reales, motion justificado, copy y launch gate). Aplica a todo desarrollo futuro y es restricción obligatoria del Visual/Immersive Pass. No cambia la paleta actual.
- Nunca escribir secretos en archivos versionados ni pedirlos en el chat. Solo `.env.local` (ignorado por git) y variables de Netlify. No leer ni imprimir valores de `.env.local` (comprobar solo nombre y largo).
- No ejecutar nada remoto en Supabase (SQL, configuración, envío de correos de Auth); el Founder lo hace a mano. No hacer solicitudes OTP/magic link de prueba por cuenta propia: el correo integrado de Supabase tiene un tope bajo.
- `NEXT_PUBLIC_HO_MODE=live` jamás en el contexto de producción de Netlify sin autorización explícita. `off` es el valor por defecto seguro.
- Idioma del producto y del Founder: español de Chile.

## Plan de la Fase G (integración live con Supabase), por etapas con revisión entre cada una
| Etapa | Contenido | Estado |
|---|---|---|
| **G1** | Clientes Supabase, variables, Auth del Admin (magic link), puerta `staff` | **TERMINADA y probada** (ver abajo) |
| **G2** | Disponibilidad y reservas LIVE (`/api/*` + service role), reglas TEST de agenda | **TERMINADA y probada** (ver abajo) |
| **G3** | Admin LIVE (Hoy, Agenda, Clientes, Cotizaciones, acciones) | **TERMINADA y probada** (ver abajo) |
| **G4** | Cotizaciones públicas + fotos en Storage `quote-photos` | **TERMINADA y probada** (ver abajo); pendiente de commit |
| **G5** | Endurecimiento para producción. **G5.1** límite de frecuencia + cabeceras/CSP (código listo, pendiente de commit) · **G5.2** limpieza programada + procedimiento de datos TEST · **G5.3** pruebas persistentes en `scripts/qa/` + branch deploy | En curso: G5.1 lista para revisión; revisión del Founder entre etapas |

## Estado verificado (2026-10-04)
- Rama `v1-operativa`: Fases A a F + auditoría SQL (`563a9ee`) + G1 (`a8b9670`, ya en `origin/v1-operativa`) + G2 (último commit local; **sin push**). `main` sigue en `4fe9f73`.
- **Verificaciones de cierre de G3:** lint OK, `tsc` OK, builds `off`, `demo` y `live` OK; la service role no aparece en ningún bundle.
- `AGENTS.md` y `CLAUDE.md` siguen sin commitear (decisión del Founder; los regenera `next dev`).
- `tsc` puede fallar de forma transitoria con duplicados tipo `routes.d 2.ts` en `.next/types` cuando se compila mientras hay otro proceso (iCloud crea copias en conflicto): repetir `tsc`; si persiste, borrar `.next` (ojo: detiene `next dev`).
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

## G2: lo que existe (reservas y disponibilidad LIVE)
- **Modos:** `bookingEnabled` = `demo` o `live` (web pública `/agendar`). `quoteEnabled` = solo `demo` (Cotizar se habilita en G4); en live los botones Cotizar degradan a WhatsApp y las FAQ (que describen ambas funciones) se ocultan. `off` y `demo` no cambian. En `off` las rutas `/api/*` responden 404.
- **Servidor** (`src/lib/server/`, todo con `import "server-only"`): `api.ts` (respuestas `no-store`, `liveOnly`, revisión de origen, lectura de JSON con tope de 8 KB, log sin datos personales), `availability.ts` (carga reglas, bloqueos y reservas con la service role y llama a `computeAvailability`), `appointments.ts` (validación estricta del cuerpo, reutiliza `src/lib/validation.ts`), `codes.ts` (códigos `HO-XXXX` con `crypto`).
- **Service role:** `src/lib/supabase/service.ts` (`server-only`). La variable `SUPABASE_SERVICE_ROLE_KEY` solo existe en `.env.local`; no está en ningún bundle.
- **`GET /api/availability`:** devuelve `{ availability, testRules }` (solo fechas y horas; sin datos personales). Sin reglas o sin `min_advance_hours`/`horizon_days` en `settings`, la agenda queda CERRADA (no se inventan horarios). V1: una ventana por día, mismo largo de bloque, capacidad 1 (si no, responde 503 y registra el error).
- **`POST /api/appointments`:** orden: modo live, origen, JSON (tope 8 KB), validación de tipos y de campos, honeypot (campo `website` lleno: responde 200 con código falso y NO guarda), revisión de disponibilidad, y guardado con la función SQL `create_appointment_request` (migración `0003`, una sola transacción: cliente + vehículo + cita; si la hora ya se tomó se revierte todo; sin huérfanos). Códigos: 200 `{code}`, 400 `invalid`, 409 `slot_taken` (también para hora bloqueada), 429 `too_many` (tope de 3 solicitudes vigentes por teléfono, definido en la función SQL, anti-abuso, no regla de H&O), 503 `unavailable`, 403 origen ajeno, 413 cuerpo grande, 415 sin JSON.
- **Cliente** (`src/lib/data/live-api.ts`): solo habla con `/api`. `getPublicApi()` devuelve `liveApi` en live. `HoPublicApi` ganó `getAvailabilityNotice?()` y `ApiErrorCode` ganó `too_many`.
- **UI mínima:** `/agendar` en live muestra "Horarios de prueba: todavía no están confirmados por H&O." mientras `settings.availability_status.confirmed_by_business` no sea `true`; campo honeypot oculto en el paso final; mensaje propio para `too_many`; el texto "no hay espacio en el navegador" ahora es solo de demo.
- **SQL de G2 (ya ejecutado por el Founder):** `supabase/migrations/0003_create_appointment.sql` (función atómica, solo `service_role` puede ejecutarla; un teléfono o patente conocidos no se sobrescriben) y `supabase/test-data/g2_test_availability.sql` (**reglas TEST, NO confirmadas por H&O**: lunes a viernes 09:00–18:00, bloques de 60 min, capacidad 1, mínimo 24 h, horizonte 30 días; marca `availability_status` en `settings`). Probados antes en Postgres local (PGlite).

### Pruebas de G2 (2026-10-04, contra Supabase real, desde localhost)
PASS: disponibilidad real desde Supabase (22 días hábiles, solo lunes a viernes; mínimo de 24 h respetado); solicitud creada desde el navegador y guardada en `appointments` como `pendiente`; **concurrencia: 8 solicitudes simultáneas a la misma hora -> exactamente 1 con 200 y 7 con 409, 1 sola reserva vigente, 1 cliente y 1 vehículo creados (sin huérfanos)**; un `time_block` TEST en una hora libre la hizo desaparecer de la API y al eliminarlo reapareció; cancelar `HO-YEDF` (pendiente -> cancelada) liberó 2026-10-05 17:00; rechazos sin tocar la base (415, 400, 413, 403, 409 fuera de agenda); honeypot responde 200 sin guardar; `off` -> `/api/*` 404 y `/agendar` "Pronto podrás"; la service role no aparece en `.next/static` ni `.next/server`, ni su nombre de variable ni la RPC en el navegador; la clave publicable aparece en 1 archivo del cliente (esperado). El Founder comprobó además en incógnito que la hora ocupada desaparece.
Limitación: desde fuera no se distingue si un 409 salió de la revisión previa de la API o del índice único; el camino solo-base-de-datos se probó en Postgres local, no con una carrera directa sobre la RPC en Supabase (el Founder lo consideró innecesario).

### Datos TEST que quedan en Supabase (NO limpiados; limpiar antes de entregar a Diego y Cristóbal con el SQL de limpieza revisado por el Founder)
- `appointments`: `HO-YEDF` (cancelada, 2026-10-05 17:00, de "TEST Concurrencia 1"), `HO-XDMX` (pendiente, 2026-10-06 10:00, reserva manual del Founder; **no tocar**).
- `customers`: "TEST Concurrencia 1" y el cliente de `HO-XDMX`. `vehicles`: `TSTA01` y el de `HO-XDMX`.
- `availability_rules` (5 filas TEST), `settings` (`min_advance_hours`, `horizon_days`, `availability_status`).
- `time_blocks`: vacía (el bloqueo TEST de la prueba se eliminó).

## G3: lo que existe (Admin LIVE)
- **Lectura** (`src/lib/data/live-admin.ts`): en el navegador, con la sesión del staff (clave anon + JWT; manda RLS, nunca la service role). `fetchAdminSnapshot(db)` trae reservas con cliente y vehículo (embebidos), bloqueos (desde hace 30 días), cotizaciones, `availability_rules` y `settings`, y los mapea al modelo existente (`Appointment`, `Quote`, `TimeBlock`). Teléfonos: la base guarda dígitos (`56912345678`) y el Admin los muestra como `+56 9 1234 5678` (`formatPhoneDisplay`). Límites: 1000 reservas, 500 cotizaciones.
- **Almacén compartido:** una sola lectura para todas las pantallas; se refresca al volver a la pestaña, al recuperar conexión y cada 30 s con la pestaña visible. Si falla, conserva lo último visto y el shell muestra "No pudimos actualizar los datos. Reintentar". Realtime no se usa (requeriría SQL de publicación).
- **Hook** `useAdminData` (`src/lib/data/use-admin.ts`): `demo` y `live` son dos hooks distintos elegidos por la constante `hoMode`. Devuelve además `rules` (las de la base en live; las demo en demo), `testRules`, `error` y `refresh`. En live nunca se lee `localStorage`.
- **Acciones** (`createLiveAdminApi`, inyectable para pruebas): estado de reserva (confirmar, en servicio, cancelar, deshacer), terminar con trabajo hecho y km, cambiar hora (valida con `computeAvailability` y las reglas de la base, sin el mínimo de 24 h), bloquear/desbloquear hora o día completo (`created_by` = staff), estado de cotización. Un `update` bloqueado por RLS (0 filas) cuenta como fallo. Errores de la base: `23505` de `appointments_one_active_per_slot` y el trigger "Hora bloqueada" se traducen a `slot_taken`.
- **Pantallas:** Agenda, Hoy y "Cambiar hora" usan `data.rules`; `useAppointmentActions` y `QuoteActions` muestran mensajes simples si algo falla (sin conexión, hora tomada) y no el aviso de "listo". El aviso temporal de G1 se reemplazó por: error con "Reintentar" y, mientras las reglas sean TEST, "Agenda de prueba: las reglas de horario son TEST y no están confirmadas por H&O".
- **Historial del vehículo:** se deriva de `appointments.work_done`/`km` (la ficha del cliente muestra el trabajo terminado y el último km). `vehicle_service_history` sigue sin usarse.
- **Pendiente en G3 (a propósito):** las fotos de cotización (G4). La landing pública no se tocó.

### Pruebas de G3 (2026-10-04, contra Supabase real, código REAL del Admin con una sesión de staff verdadera)
Se obtuvo una sesión de staff con `auth.admin.generateLink` + `verifyOtp` (sin enviar correo) y se ejecutó `createLiveAdminApi` / `fetchAdminSnapshot` con ella. **57 comprobaciones, todas OK:**
- **Sin sesión (anon):** no puede leer ninguna de las 7 tablas (error `42501`), ni insertar en `time_blocks`, ni actualizar `appointments`, ni ejecutar `create_appointment_request`.
- **Staff:** ve su fila en `public.staff`, ve todas las reservas (incluida `HO-XDMX`), reglas y aviso TEST; las solicitudes nuevas llegan como `pendiente` con nombre, teléfono con formato y patente.
- **Acciones persistentes:** confirmar; "llegó el auto"; terminar con trabajo y km 85000; cancelar libera la hora en la web pública y deshacer la vuelve a ocupar; cambiar hora libera la anterior y ocupa la nueva.
- **Conflictos:** cambiar a hora ocupada, a día sin atención (sábado) o a hora bloqueada -> `slot_taken`. Además, la BASE rechaza una doble reserva (`23505`) y mover una cita a una hora bloqueada (trigger) aunque se evada la validación del cliente.
- **Bloqueos:** bloquear hora (con `created_by`), la hora desaparece de la web pública; bloquear dos veces no duplica; desbloquear la devuelve; lo mismo con un día completo.
- **Historial y búsqueda:** la ficha muestra trabajo y km; búsqueda por nombre, teléfono y patente; sin coincidencias devuelve vacío.
- **Cotizaciones:** el Admin ve la cotización con su cliente y auto; los estados `en_revision`, `respondida` y `nueva` persisten.
- **Integridad:** `HO-XDMX` quedó idéntica; `time_blocks` volvió a 0 filas.
NO probado aún (manual, en el navegador del Founder): interfaz del Admin en móvil con datos reales, sesión/logout en el Admin con datos, y "Acceso denegado" con un usuario Auth fuera de `staff` (falta crear ese usuario). Un usuario no staff no fue probado con una sesión real.

### Datos TEST creados en G3 (NO limpiados)
- `appointments`: `HO-CK3Y` (completada, "TEST Admin G3 1", km 85000) y `HO-X2NT` (pendiente, "TEST Admin G3 2", movida a 2026-10-06 12:00).
- `customers`: "TEST Admin G3 1", "TEST Admin G3 2" y "TEST Admin G3 Cotizacion". `vehicles`: `TSTB01`, `TSTB02`.
- `quotes`: `HO-CT3A` (estado `nueva`).
- Siguen de G2: `HO-YEDF` (cancelada), `HO-XDMX` (reserva manual del Founder, no tocar), clientes/vehículos TEST y las reglas TEST.
- `time_blocks`: vacía.

## Skills de Emil Kowalski (.claude/skills)
Instaladas el 2026-10-04 con `npx skills add emilkowalski/skills -a claude-code -s '*' -y` (proyecto, no global): 14 skills en `.claude/skills/` más `skills-lock.json` en la raíz. Son solo Markdown (ningún archivo de código), no afectan lint, `tsc` ni build. **Decisión del Founder:** versionarlas para trabajar desde otros computadores, pero en un commit SEPARADO del de G3. Tres no aplican a una web Next.js (`animate-expo`, `write-swift`, `apple-design`). Relevantes para el Visual/Immersive Pass: `animate`, `emil-design-eng`, `mobile-native`, `review-animations`, `improve-animations`, `find-animation-opportunities`, `break-ui`, `prototype`.

## G5: decisiones aprobadas por el Founder (2026-10-04)
- **Etapas con revisión entre cada una** (no avanzar sola): G5.1 rate limiting + seguridad; G5.2 limpieza programada + procedimiento TEST; G5.3 QA persistente + branch deploy.
- **Límites por IP (aprobados):** `GET /api/availability` 60/min; `POST /api/appointments` 5/10 min y 15/día; `POST /api/quotes/uploads` 8/10 min y 20/día; `POST /api/quotes` 5/10 min. IP **hasheada con `RATE_LIMIT_SALT`**, nunca en claro. Se mantienen honeypot, topes por teléfono, validación en servidor y límites de tamaño.
- **Limpieza programada:** **Netlify Scheduled Functions** (`netlify/functions/`, sin tocar `netlify.toml`; corren SOLO en deploys de producción, 30 s de tope). Ruta `/api/cron/cleanup` protegida con `CRON_SECRET`: borra solo fotos huérfanas de más de 24 h y purga contadores viejos; **nunca** archivos de cotizaciones guardadas. No se limpian todavía los datos TEST.
- **QA:** `scripts/qa/` con README y pruebas repetibles (puede agregarse `tsx` como devDependency), ejecutables desde otro computador. **Ninguna prueba destructiva corre sola; las que escriben en Supabase exigen una acción o autorización explícita.**
- **CSP:** solo el básico de bajo riesgo (sin nonces ni política estricta de scripts, que implicaría una refactorización mayor).
- **CAPTCHA (Cloudflare Turnstile): NO** en V1; queda como defensa futura si hay abuso real. No agregar fricción.
- **SMTP: sin proveedor decidido. BLOQUEO DE LANZAMIENTO, no de G5.** Después se presentarán opciones simples (costo, facilidad, dominio homotors.cl, confiabilidad, Supabase Auth, bajo volumen). No configurar ningún proveedor todavía.
- **Notificaciones:** una **G6 separada** (evaluar correo, push y WhatsApp y elegir lo más práctico para Diego y Cristóbal). No implementar todavía.
- **Retención de fotos y cotizaciones:** **sin política definitiva**; pendiente para la Privacy Policy. **No hay eliminación automática de cotizaciones reales ni de sus fotos**; la limpieza solo afecta archivos huérfanos.
- **Backups:** no se modifica nada por ahora. **Riesgo a documentar y revisar antes del lanzamiento:** el plan gratuito de Supabase no incluye restauración a un punto en el tiempo (hay copias diarias solo en planes de pago); opciones: pasar a un plan con respaldos, o exportar periódicamente con `pg_dump`/script a un lugar seguro.
- **Branch deploy:** el push se autoriza SOLO al llegar a G5.3 con G5.1 y G5.2 terminadas y validadas. Antes del push: listar los commits a subir, confirmar que no hay secretos, que `main` no se modifica y qué variables configurar en Netlify. Sin merge a `main` ni deploy de producción.
- **Siguen vigentes:** paleta sin cambios, sin Visual/3D Pass, sin tocar Hero/About/services, sin borrar datos TEST, sin Privacy/Terms, sin tocar el dominio, `DESIGN_STANDARD.md` obligatorio.

## G5.1: lo que existe (límite de frecuencia y seguridad)
- **Migración `0005_rate_limits.sql`** (ejecutada por el Founder): tabla `rate_limits` (clave, inicio de ventana, conteo; RLS sin políticas; sin permisos para anon/authenticated; sin columna de IP), `rate_limit_hit(clave, límite, ventana)` (conteo atómico con `INSERT ... ON CONFLICT`, devuelve permitido, conteo y `retry_after`) y `rate_limit_purge()` (borra ventanas de más de 2 días; la usará la limpieza de G5.2). Además purga de forma oportunista (2 % de las llamadas). Solo `service_role` ejecuta las funciones.
- **`src/lib/server/rate-limit.ts`:** `LIMITS` (los valores aprobados), `clientIp` (cabecera `x-nf-client-connection-ip` de Netlify, o `x-real-ip`; NO se usa `x-forwarded-for` porque su primer valor lo puede escribir el visitante), `hashIp` (HMAC-SHA256 con `RATE_LIMIT_SALT`, 32 hex) y `enforceRateLimit`. Claves `<ruta>:<ventana>:<hash>`. Se evalúa primero la ventana corta, así un bloqueo corto no gasta el cupo diario. Respuesta 429 con `Retry-After`, mensaje en español ("Espera 8 minutos…", "…3 horas…") y `no-store`.
- **Falla abierta, con registro:** sin IP confiable, sin `RATE_LIMIT_SALT` o si la base falla, la petición PASA y se registra el motivo (sin IP ni secretos). Un fallo del limitador no deja sin servicio a los clientes. **Launch gate: confirmar que Netlify entrega la cabecera de IP y que `RATE_LIMIT_SALT` está configurada** (se verifica en el branch deploy).
- **Rutas:** las 4 rutas públicas validan origen, aplican el límite ANTES de leer el cuerpo y luego siguen igual que antes. `/api/availability` agrega `Cache-Control: public, max-age=0, s-maxage=15, stale-while-revalidate=30` (las respuestas servidas desde la CDN no gastan cupo; la reserva vuelve a validar la hora al enviarse).
- **`next.config.ts`:** `poweredByHeader: false` y cabeceras: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (cámara solo del propio origen; las fotos usan `<input type="file">`), `X-Frame-Options: DENY`, `Strict-Transport-Security: max-age=31536000` (sin includeSubDomains ni preload hasta decidir el dominio) y CSP de bajo riesgo `base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'`.
- **Variable nueva (secreta, solo servidor):** `RATE_LIMIT_SALT` (`openssl rand -hex 32`). Está en `.env.local` y en `.env.example` (sin valor). En Netlify se usará una distinta.

### Pruebas de G5.1 (2026-10-04; servidor de producción real contra Supabase; IPs 203.0.113.x en la cabecera de la plataforma)
**Todas OK:** disponibilidad 200 con caché de 15 s y sin datos personales; reservas 5 pasan y la 6ª es 429 con `Retry-After` de 428 s; el 429 es claro y `no-store`; otra IP no se ve afectada; cambiar `x-forwarded-for` no evita el bloqueo; tope diario (contador sembrado en 14: la 15 pasa, la 16 es 429 con ~3,3 h); subidas 8 pasan y la 9ª es 429, y tope diario de 20; cotizaciones 5/10 min. **Concurrencia real:** 20 cotizaciones a la vez -> exactamente 5 pasan y 15 son 429; 12 reservas a la vez -> 5 y 7; 15 subidas a la vez -> 8 y 7; 70 consultas de disponibilidad a la vez -> 60 y 10. Sin cabecera de IP el limitador se omite y se registra. **Privacidad:** la tabla no contiene ninguna IP (18 filas revisadas), todas las claves tienen la forma esperada y el hash solo se reproduce con la sal real. **Flujos legítimos con el limitador activo:** reserva real (`HO-GGKU`), cotización sin fotos (`HO-CTZV`) y una cotización con 1 foto desde el navegador (`HO-CNZQ`). **Navegador:** `/agendar` muestra horas, `/cotizar` envía con foto, el acceso del Admin carga, 0 errores de consola con el CSP. **Cabeceras:** presentes en `/`, `/cotizar`, `/admin` y `/api/availability`; sin `X-Powered-By`. **Regresión:** G2 (disponibilidad, validaciones, honeypot), G3 (lectura del Admin) y G4 (`g4-storage`: límites, archivos falsos, subida incompleta, privacidad del bucket y limpieza de huérfanos) OK. **QA:** lint OK; `tsc` OK; builds `off`, `demo` y `live` OK; `off` -> las 3 APIs 404; `demo` -> `/api/quotes` 404 y `/agendar` y `/admin` 200; `npm audit --omit=dev` 0 vulnerabilidades; ni el valor de la service role ni el de la sal ni sus nombres aparecen en el navegador.
Limitación conocida: los contadores usan ventana fija (puede haber una ráfaga de hasta el doble en el cambio de ventana). La cabecera de IP de Netlify no se pudo verificar fuera de Netlify.

### Datos TEST creados por G5.1 (NO limpiados)
`HO-GGKU` (reserva 2026-10-06 14:00, "TEST G5.1 Reserva"), `HO-CTZV` y `HO-CNZQ` (cotizaciones "TEST G5.1 Cotizacion" y "TEST G5.1 UI", esta con 1 foto), vehículo `TSTG53`, y filas en `rate_limits` con hashes de IPs de documentación (inofensivas; las purga `rate_limit_purge`).

## G4: lo que existe (cotizaciones LIVE con fotos privadas)
- **Flujo del cliente** (`src/lib/data/live-api.ts`, `requestQuote`), en 3 pasos; ninguna cotización existe hasta el último:
  1. `POST /api/quotes/uploads` `{count: 1..4}` -> `{quoteId, uploads:[{path, signedUrl}]}`: URLs FIRMADAS de subida (una por foto, ruta fija `quotes/<quoteId>/<uuid>.jpg`, vencen en 2 h). No crea nada en la base.
  2. El navegador sube cada JPEG (ya comprimido a 1280 px, calidad 0,72) con `PUT` directo al almacenamiento usando su URL firmada. No hace falta ninguna clave en el navegador.
  3. `POST /api/quotes` `{quoteId, paths, datos...}`: el servidor valida el cuerpo, **lee los archivos reales** y exige JPEG de verdad (tamaño 500 B a 2 MB, inicio `FF D8 FF`, fin `FF D9`; el bucket solo valida el tipo que DECLARA el cliente), y llama a `create_quote_request` (migración `0004`: cliente + vehículo opcional + cotización + fotos en una transacción).
- **Subida incompleta o inválida:** si falta un archivo, no es JPEG, la base rechaza algo o hay error, no se crea la cotización y **el servidor borra las fotos ya subidas**. Si el cliente nunca envía el paso 3 quedan archivos huérfanos sin fila en `quotes`: los elimina `cleanupOrphanUploads` (`src/lib/server/quote-photos.ts`; solo borra carpetas SIN cotización y con archivos de más de 24 h; tope de 500 carpetas por pasada). Hoy se ejecuta de forma oportunista (1 de cada 5 llamadas a `/api/quotes/uploads`). **Pendiente en G5:** una limpieza programada, porque no depende de que haya tráfico.
- **Máximo 4 fotos:** validado en el servidor (`count` y `paths`), en `create_quote_request` (`too_many_photos`) y por el trigger `quote_photos_max4` de `0001` (también con inserción directa). Cada ruta debe pertenecer a la cotización (`quotes/<id>/...`), se valida en el servidor y en la función SQL.
- **Honeypot** (campo `website`), tope de 8 KB, revisión de origen y validación estricta de tipos, igual que `/api/appointments`. Tope anti-abuso de **5 cotizaciones abiertas** (`nueva` o `en_revision`) por teléfono, en la función SQL (constante, no es una regla de H&O).
- **Admin** (`src/lib/data/live-admin.ts`): la consulta de cotizaciones trae `quote_photos` y firma **URLs de lectura de 1 hora con la sesión del staff** (política `staff read quote photos` de `0002`); se guardan en memoria y se renuevan 15 min antes de vencer para que las fotos no se recarguen en cada refresco; `clearPhotoUrls()` las olvida al cerrar sesión. Ninguna foto tiene URL pública ni se puede enumerar sin sesión de staff. Las pantallas de Cotizaciones (miniaturas, detalle, visor ampliable, Llamar, WhatsApp y Nueva -> En revisión -> Respondida) no cambiaron: ya recibían `photos: string[]`.
- **Modos:** `quoteEnabled` = `demo` o `live`. En live `/cotizar` ofrece el flujo (sin aviso DEMO) y las FAQ vuelven a mostrarse; `off` y `demo` no cambian.
- **No se promete precio ni tiempo de respuesta** (los textos del flujo no cambiaron).

### Migración `0004_create_quote.sql`
Ejecutada por el Founder con éxito. Función `create_quote_request`, solo ejecutable por `service_role`. Probada antes en Postgres local (PGlite): sin fotos, 1 foto, 4 fotos con patente; 5 fotos y rutas de otra cotización se rechazan sin dejar nada a medias; código repetido (23505); tope de abiertas; no sobrescribe nombre de un teléfono conocido; `anon` y `authenticated` no pueden ejecutarla; la base rechaza una 5ª foto aunque se inserte directo.

### Pruebas de G4 (2026-10-04, Supabase real, desde el navegador integrado)
- **Sin necesitar `0004` (57 comprobaciones OK):** límites de `/api/quotes/uploads` (0, 5, texto, negativo, decimal, sin JSON, origen ajeno); URLs firmadas bajo `quotes/<quoteId>/`; imagen de 2,004 MB y tipo `text/plain` rechazados por el bucket; la URL firmada no sirve para otra ruta ni sobrescribe; **texto disfrazado de `.jpg` -> 400, sin cotización y fotos borradas**; **subida incompleta -> 400, sin cotización y fotos borradas**; 5 rutas, ruta ajena y `..` rechazadas; honeypot no guarda; sin sesión no se puede listar, descargar ni firmar; la limpieza de huérfanos respeta subidas recientes.
- **Cotizaciones reales por la interfaz de `/cotizar` (live):** sin fotos `HO-CVB3` (sin patente -> sin fila de vehículo); 1 foto `HO-C98Y` (se probó antes archivo inválido: "No pudimos abrir esa foto", PDF: "Ese archivo no es una foto", imagen de 24 MP aceptada y comprimida, y quitar una foto antes de enviar); 4 fotos `HO-CDUG` (la interfaz limita a 4: "Ya tienes las 4 fotos" y no ofrece más; 6 archivos de golpe solo dejan entrar 4). Todas con éxito, referencia HO-C…, sin promesa de precio ni plazo. En Supabase: 3 cotizaciones `nueva`, 5 fotos que son JPEG reales de ~100 KB (la de 24 MP quedó en ~110 KB), cada ruta bajo su cotización, 0 archivos huérfanos.
- **Admin (sesión de staff real):** las 3 cotizaciones aparecen con cliente, auto, descripción y servicio; miniaturas y detalle cargan las fotos; el visor las amplía (1280 px) con botones Anterior/Siguiente y flechas del teclado, y cierra; Llamar (`tel:`) y WhatsApp (`wa.me`) funcionan; **Nueva -> En revisión -> Respondida persiste tras recargar y en Supabase**.
- **Privacidad:** todas las imágenes del Admin usan URLs firmadas (`/object/sign/...?token=`), de 60 minutos; sin token, con la ruta pública, con el token en otra ruta, y listando el bucket sin sesión, todo da 400; ninguna URL pública; la service role no aparece en la página.
- **QA final:** lint OK; `tsc` OK (a veces falla de forma transitoria por copias "xxx 2.ts" de iCloud en `.next/types`; repetir); builds `off`, `demo`, `live` OK; la service role no está en `.next/static` ni `.next/server` y su nombre de variable/RPC no aparece en el navegador; la clave publicable aparece en 1 archivo (esperado). **`off`:** `/api/quotes`, `/api/quotes/uploads` y `/api/availability` dan 404 y `/agendar` y `/cotizar` muestran "Pronto podrás…". **`demo`:** `/cotizar` envía con foto y guarda solo en el navegador, con aviso DEMO y sin honeypot; las APIs dan 404. **Regresión G2/G3:** disponibilidad, validaciones y honeypot de reservas, y lectura del Admin con la consulta nueva, OK.

### Datos TEST creados por G4 (NO limpiados; incluir en el SQL de limpieza antes de entregar a Diego y Cristóbal)
- `quotes`: `HO-CVB3` (nueva), `HO-C98Y` (nueva), `HO-CDUG` (respondida; se usó para probar estados). `quote_photos`: 5 filas. Bucket `quote-photos`: 5 archivos bajo `quotes/<id>/`.
- `customers`: "TEST Cotiz G4 A/B/C" (teléfonos 56955500301 a 56955500303). `vehicles`: `TSTC01`, `TSTC02`.
- Quedan además los de G2 y G3 (ver arriba). Una sesión de prueba (B) del usuario staff quedó abierta en un proceso ya cerrado: su token de renovación solo existía en la memoria de ese proceso.

## Mejora de acceso al Admin (sesión persistente y correo recordado)
- **Sesión:** la cookie de Supabase dura 400 días (`@supabase/ssr`), el navegador la renueva solo y `src/proxy.ts` la renueva en cada visita a `/admin`; no hay expiración ni cierre automático propio. Revisar en Supabase (Authentication -> Sessions) que NO estén activados "Time-box user sessions" ni "Inactivity timeout".
- **Correo recordado** (`src/lib/admin-memory.ts`): solo el último correo en `localStorage` (`ho-admin-last-email`), y solo cuando alguien YA entró como staff (lo guarda `AdminProvider`). Nunca tokens ni secretos. Recordarlo no concede acceso. Sin sesión, `AdminGate` muestra el campo prellenado con "Usar otro correo".
- **Cerrar sesión** cierra solo ESTE dispositivo (`signOut({ scope: "local" })`; el valor por defecto de Supabase es global y cerraría también la app instalada) y conserva el correo recordado.
- **`/auth/callback`** acepta tokens `email` y `magiclink` y registra (sin secretos) el código de error de Supabase.
- **Limitación iPhone:** una app instalada en la pantalla de inicio tiene almacenamiento propio, separado de Safari. El enlace del correo abre Safari, así que la sesión no pasa a la app instalada: Diego y Cristóbal tendrían que ingresar una primera vez dentro de la app. El código de 6 dígitos (requiere poder editar la plantilla de Supabase, ver SETUP) lo resuelve. En Android con Chrome las cookies sí se comparten.
- **Aprendizaje de pruebas:** en Supabase cada usuario tiene UN solo token de enlace vigente; generar un segundo enlace con `generateLink` invalida el primero. En pruebas hay que consumir cada enlace antes de generar el siguiente.
- **Pruebas reales de la mejora (2026-10-04, navegador integrado con el callback real; 2 enlaces `generateLink`, A consumido antes de generar B):** entrar con el enlace lleva directo a "Hoy"; la cookie dura 400 días (`SameSite=Lax`, path `/`); `localStorage` solo contiene el correo (el hash coincide con el del staff) y ningún token; recargar sigue dentro; `/admin?source=pwa` (el `start_url` del manifiesto) entra directo; una pestaña nueva entra directo; **renovación:** con el token marcado como vencido en la cookie, recargar siguió dentro y el token se renovó solo (cambió y volvió a durar 60 min); **cerrar sesión:** vuelve al acceso, borra la cookie, conserva el correo y lo muestra prellenado con la pista "Último correo usado en este equipo"; **la cookie vieja restaurada ya no entra** (el servidor revocó esa sesión); "Usar otro correo" vacía el campo, le da el foco y conserva el correo en el equipo, y se puede escribir otro; sin sesión ninguna ruta `/admin` filtra datos; **la sesión B siguió viva tras cerrar la A** (el cierre es solo de ese dispositivo).

### Incidente de correo en G1 (aprendizajes)
- Se llegó a HTTP 429 en `/auth/v1/otp`. El correo integrado de Supabase permite **2 correos por hora para todo el proyecto** (incluye invitaciones), solo a **miembros de la organización**, y 1 enlace por minuto por usuario. No sirve para producción.
- **Antes de entregar a Diego y Cristóbal hay que configurar un SMTP propio** (Authentication → SMTP Settings; luego el tope inicial es 30 por hora, ajustable). Requiere decidir proveedor y remitente (idealmente del dominio homotors.cl). Decisión del Founder, pendiente.
- El mensaje del 429 ya no promete "un minuto".

## Supabase
- Proyecto **"H&O Motors"**: `0001_ho_core.sql` y `0002_storage.sql` **ejecutadas con éxito** por el Founder. Email Auth habilitado, "Allow new users to sign up" y anonymous sign-ins deshabilitados, Site URL de Netlify (`incomparable-yeot-4a4df6.netlify.app`) y Redirect URLs de Netlify y localhost con comodín `/**`.
- Existe al menos un usuario de prueba en `auth.users` y en `public.staff`. **Diego y Cristóbal NO están incorporados** hasta que el Founder valide todo.
- `0001`, `0002` y `0003` ejecutadas. Datos TEST de G2 descritos arriba. Las reglas de agenda cargadas son TEST (no confirmadas por H&O).
- Pasos del Founder: `docs/SUPABASE_SETUP.md`.

### Auditoría de `0001_ho_core.sql` (qué se corrigió)
Seguridad: `anon` sin permisos; políticas solo `to authenticated` + `is_staff()`; `is_staff()` sin acceso de anon; `staff` de solo lectura por API. Doble reserva: índice único parcial + `capacity` fijada en 1 + trigger que impide reservar en horas/días bloqueados. Bloqueos: dos índices únicos parciales. Clientes: `phone` solo dígitos y único. Cotizaciones: marca/modelo/patente en la propia cotización. Fotos: trigger con bloqueo de fila (máx. 4), `storage_path` validado y único. Tracking: `token_hash` SHA-256 hex. Además: límites de largo, CHECK de email, índices en claves foráneas, `work_done`/`km` en `appointments`, `search_path` fijo, migración transaccional.
Límites conocidos (no se resuelven en SQL): el índice único solo detecta mismo `slot_time` exacto; que la hora sea válida según reglas y anticipación lo valida el servidor. No hay registro de auditoría de cambios de estado. Un cliente no se puede borrar mientras tenga citas/cotizaciones. Una patente pertenece a un solo cliente (`unique(plate)`).

## Fase posterior: "H&O Immersive" (experiencia 3D / motion). Corregida 2026-10-04
**NO se implementa durante G4 ni G5.** Se hace cuando el backend operativo esté terminado y solo con aprobación explícita de una propuesta previa.

### Qué NO está aprobado (importante)
- **La paleta de colores NO cambia por ahora.** Se conserva la paleta original actual de H&O (azul y dorado), junto con el logo y la identidad de marca. **No reemplazar azul/dorado y no documentar ninguna paleta nueva como decisión aprobada. Cualquier cambio cromático requiere la aprobación del dueño de H&O.**
- Un posible giro hacia blanco / negro / grafito es **solo una idea sujeta a validación con el dueño de H&O**. Hasta nueva instrucción del Founder no se toma como dirección ni se implementa. Si más adelante se valida, se registra aquí como decisión nueva.

### Qué SÍ está aprobado para la fase Immersive
- Experiencia **3D** y **profundidad** (capas, perspectiva, CSS 3D).
- **Motion premium**, **scroll choreography** y **microinteracciones**.
- Composición más innovadora y **minimalista**, con una sensación sustancialmente más **premium**.
- **Fotografía real de H&O** como protagonista; no sustituirla por imágenes genéricas ni generadas con IA cuando exista fotografía real adecuada. (El Founder ya entregó fotografías reales.)
- Explorar CSS 3D, WebGL y Three.js **solo cuando aporten claramente más valor que una solución CSS/DOM** y mantengan buen rendimiento en móvil.
- Usar activamente las skills instaladas de Emil Kowalski (`.claude/skills/`): `emil-design-eng`, `animate`, `animation-vocabulary`, `find-animation-opportunities`, `improve-animations`, `review-animations`, `mobile-native`, `break-ui` y, cuando sea útil, `prototype`.

### Restricciones que siguen vigentes
- **Cursor: cualquier efecto ligado al cursor queda DESACTIVADO por defecto** (decisión del Founder). Si aparece una interacción puntual que aporte a la experiencia 3D, se propone primero y se espera su aprobación.
- **Obligatorias para esta fase: `docs/DESIGN_STANDARD.md`** (nunca inventar reseñas, cifras ni fotos; fotografía real de H&O; cada animación justificada; sin gimmicks de cursor, sin scroll hijacking ni movimiento constante; copy específico y automotriz; launch gate).
- El 3D debe ser **selectivo**, con excelente rendimiento móvil y accesibilidad (respetar `prefers-reduced-motion`), y con **claridad absoluta de Agendar y Cotizar** (nada debe competir con esas acciones).
- No es "cambiar colores": es replantear la experiencia visual (composición, profundidad, movimiento), dentro de la identidad actual.
- Los textos y la UX de los flujos Agendar/Cotizar no deberían cambiar solo por el rediseño. Si el H&O Admin adopta o no la nueva línea es una decisión pendiente.

### Cómo se hará cuando llegue el momento (el Founder pidió este orden)
1. Auditar la landing actual. 2. Estudiar las fotografías y assets reales disponibles. 3. Usar las skills de Emil Kowalski. 4. Proponer 2 o 3 direcciones/conceptos. 5. Definir los momentos 3D y de motion. 6. Estimar el impacto en rendimiento. 7. Presentar la propuesta. 8. **Esperar aprobación.** 9. Recién entonces implementar.

### Auditoría de motion ya hecha (2026-10-04, `find-animation-opportunities`, solo lectura; nada implementado)
5 oportunidades detectadas en la landing actual, para considerar en esa fase: (1) diálogo Llamar/WhatsApp `ContactChooser.tsx:47` como hoja inferior en móvil y modal con escala en escritorio; (2) menú móvil `Header.tsx:90`, solo entrada; (3) FAQ `Faq.tsx:44` con `::details-content` e `interpolate-size`; (4) cambio de auto en `PairShowcase.tsx:15`; (5) confirmación tras enviar el formulario `ServiceForm.tsx:42`. Descartadas por ya existir o por función: pista del Antes/Después, más reveals/parallax, hover/press, barra móvil y entrada del hero. Defecto aparte: los hovers de `.sweep` no están limitados a `(hover:hover) and (pointer:fine)`.

## Decisiones del Founder (vigentes)
- G1 con Magic Link; OTP de 6 dígitos queda preparado (`AUTH_METHOD`) pero depende de poder editar la plantilla de Supabase.
- Agenda TEST para G2 (aprobada): lunes a viernes 09:00–18:00, bloques de 60 min, capacidad 1, mínimo 24 h, horizonte 30 días. Debe quedar **explícitamente marcada como TEST / no confirmada por H&O** y nunca mostrarse como horario comercial. Se carga por SQL que ejecuta el Founder.
- Se usa el proyecto H&O Motors actual también para pruebas. **Antes de entregar a Diego y Cristóbal** hay que preparar y revisar un SQL de limpieza de todos los datos TEST (el Founder lo ejecuta; no se ejecuta automáticamente).
- Probar LIVE primero solo en localhost. Después, un branch deploy de `v1-operativa` con variables LIVE únicamente para ese contexto (requiere autorizar un push). Nunca LIVE en producción sin autorización.
- Historial del vehículo: se deriva de `appointments` (`work_done`, `km`); `vehicle_service_history` queda para recordatorios futuros.

## Falta (orden recomendado)
1. **Founder:** probar "Acceso denegado" con un segundo usuario fuera de `staff`; decidir SMTP propio; confirmar con H&O las reglas de agenda reales.
2. **G4 (probada):** commitear (acceso, G4 y docs en commits separados) y pasar a G5.
3. **G5** rate limiting (probable migración `0005` con límites por teléfono/IP hasheada), limpieza programada de fotos huérfanas, hardening, QA end-to-end, `netlify build`, branch deploy con variables LIVE solo para ese contexto.
4. Datos reales pendientes de H&O: horarios y reglas de agenda reales, correos de Diego y Cristóbal, dirección, horario público, email.
5. Después: notificaciones por email/push, tracking por enlace privado, WhatsApp Business Platform (opcional, con costo).

## Variables
Públicas (browser-safe): `NEXT_PUBLIC_HO_MODE`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (clave publishable/anon). Hoy en `.env.local` (ignorado por git): las tres públicas y la secreta.
Secreta/solo servidor: `SUPABASE_SERVICE_ROLE_KEY` (clave secret, ya en `.env.local`; la usan solo las rutas `/api` y `src/lib/supabase/service.ts`; jamás con prefijo `NEXT_PUBLIC_`; NO está en Netlify).
Nombres en `.env.example`; valores nunca en git.
