# H&O Motors: HANDOFF (leer primero en cada chat nuevo)

Última actualización: 2026-10-04, al cerrar la etapa G3. Mantener este archivo al día al cerrar cada tarea.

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
| **G2** | Disponibilidad y reservas LIVE (`/api/*` + service role), reglas TEST de agenda | **TERMINADA y probada** (ver abajo) |
| **G3** | Admin LIVE (Hoy, Agenda, Clientes, Cotizaciones, acciones) | **TERMINADA y probada** (ver abajo) |
| G4 | Cotizaciones públicas + fotos en Storage `quote-photos` | Pendiente de aprobación |
| G5 | Hardening, rate limiting, QA end-to-end, `netlify build` | Pendiente |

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

## Decisión de diseño para una fase posterior: "H&O Visual / Immersive Pass" (registrada 2026-10-04)
**NO se implementa durante G3 ni G4/G5.** Se hace cuando el backend operativo esté terminado. La landing pública actual (azul + dorado) es provisoria.

- **La estética azul + dorado actual queda DESCARTADA para la versión final.**
- **Nueva dirección:** predominantemente blanca, minimalista, premium, elegante, tecnológica y automotriz.
- **Referencia visual aprobada por el Founder:** una landing blanca de alto contraste, con tipografía negra grande, fotografías automotrices protagonistas, mucho espacio negativo y componentes limpios.
- **Paleta:** fondo blanco / warm white, negro o grafito, grises metálicos. **El color principal lo ponen las fotografías reales** del taller y de los autos, no la interfaz.
- **Evitar:** estética genérica de taller, exceso de gradientes, azul corporativo dominante, dorado y look "gamer".
- **Qué la hace llamativa e innovadora:** composición, fotografía, profundidad, movimiento y 3D sutil; no exceso de colores.
- **Fotografías:** incorporar las fotografías reales de H&O que ya entregó el Founder. No sustituirlas por imágenes genéricas ni generadas con IA en la versión final cuando exista fotografía real adecuada.
- **Explorar:** profundidad 3D, parallax, perspectiva, transiciones espaciales, cards con profundidad y microinteracciones premium.
- **Restricciones:** el 3D debe ser **selectivo**, con excelente rendimiento en móvil, accesibilidad (respetar `prefers-reduced-motion`) y **claridad absoluta de Agendar y Cotizar** (nada debe competir con esas acciones).
- **Alcance a decidir al planificarlo:** si el H&O Admin (hoy azul/dorado, pensado para uso rápido en el taller) adopta la nueva línea o se mantiene funcional, y la PWA (`theme_color`, íconos, `#020B12`). Los textos y la UX de los flujos Agendar/Cotizar no deberían cambiar solo por el rediseño.

## Decisiones del Founder (vigentes)
- G1 con Magic Link; OTP de 6 dígitos queda preparado (`AUTH_METHOD`) pero depende de poder editar la plantilla de Supabase.
- Agenda TEST para G2 (aprobada): lunes a viernes 09:00–18:00, bloques de 60 min, capacidad 1, mínimo 24 h, horizonte 30 días. Debe quedar **explícitamente marcada como TEST / no confirmada por H&O** y nunca mostrarse como horario comercial. Se carga por SQL que ejecuta el Founder.
- Se usa el proyecto H&O Motors actual también para pruebas. **Antes de entregar a Diego y Cristóbal** hay que preparar y revisar un SQL de limpieza de todos los datos TEST (el Founder lo ejecuta; no se ejecuta automáticamente).
- Probar LIVE primero solo en localhost. Después, un branch deploy de `v1-operativa` con variables LIVE únicamente para ese contexto (requiere autorizar un push). Nunca LIVE en producción sin autorización.
- Historial del vehículo: se deriva de `appointments` (`work_done`, `km`); `vehicle_service_history` queda para recordatorios futuros.

## Falta (orden recomendado)
1. **Founder:** probar "Acceso denegado" con un segundo usuario fuera de `staff`; decidir SMTP propio; confirmar con H&O las reglas de agenda reales.
2. **G4** cotizaciones públicas y fotos (siguiente, pendiente de aprobación): URL firmada de subida al bucket privado `quote-photos` (máx. 4 fotos, JPEG, 2 MB; el bucket ya lo impone); `POST /api/quotes` con validación y honeypot; habilitar `quoteEnabled` en live y las FAQ; en el Admin, firmar URLs de lectura de corta duración con la sesión del staff (la política `staff read quote photos` ya existe) y llenar `Quote.photos` en `mapQuote` (`src/lib/data/live-admin.ts`, hoy `[]`).
3. **G5** rate limiting (probable migración `0004` con límites por teléfono/IP hasheada), hardening, QA end-to-end, `netlify build`, branch deploy con variables LIVE solo para ese contexto.
4. Datos reales pendientes de H&O: horarios y reglas de agenda reales, correos de Diego y Cristóbal, dirección, horario público, email.
5. Después: notificaciones por email/push, tracking por enlace privado, WhatsApp Business Platform (opcional, con costo).

## Variables
Públicas (browser-safe): `NEXT_PUBLIC_HO_MODE`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (clave publishable/anon). Hoy en `.env.local` (ignorado por git): las tres públicas y la secreta.
Secreta/solo servidor: `SUPABASE_SERVICE_ROLE_KEY` (clave secret, ya en `.env.local`; la usan solo las rutas `/api` y `src/lib/supabase/service.ts`; jamás con prefijo `NEXT_PUBLIC_`; NO está en Netlify).
Nombres en `.env.example`; valores nunca en git.
