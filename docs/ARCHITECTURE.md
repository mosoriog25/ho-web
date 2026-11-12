# H&O V1 operativa: arquitectura

Rama de trabajo: `v1-operativa`. Línea base de producción: commit `4fe9f73` (`main`). No se modifica `netlify.toml`.

## Modos (`NEXT_PUBLIC_HO_MODE`)
| Modo | Qué hace |
|---|---|
| `off` | Reservas apagadas. La web se comporta como en producción hoy (WhatsApp/teléfono). **Valor por defecto en producción.** |
| `demo` | Reservas y Admin con datos locales del navegador (localStorage), con aviso DEMO. Valor por defecto en `npm run dev`. |
| `live` | Backend real (Supabase). G1: acceso al Admin. G2: `/agendar` con disponibilidad y solicitudes reales. G3: Admin con datos reales. G4: cotizaciones públicas con fotos privadas. |

Así, aunque esta rama se mezcle por error, la web pública no muestra reservas de prueba.

## Rutas
Públicas: `/`, `/agendar` (Fase B), `/cotizar` (Fase D). Privadas (Fase C): `/admin`, `/admin/agenda`, `/admin/cotizaciones`, `/admin/clientes`. Todo `/admin` irá con `noindex` y `robots` bloqueado.

## Capas de datos (`src/lib/data`)
- `types.ts`: modelos y la interfaz `HoPublicApi` (lo que usa el cliente público).
- `demo-api.ts`: implementación demo (localStorage). Todo dato demo está marcado `isDemo`.
- `index.ts`: `getPublicApi()` es el único punto de entrada. En producción devolverá un cliente HTTP a `/api/*`.
- `src/lib/availability.ts`: cálculo puro de horas libres, **compartido con el servidor** (misma lógica en demo y producción).
- `src/lib/validation.ts`: validación compartida (UX en el cliente, seguridad real en el servidor).

## Configuración centralizada
- `src/config/services.ts`: servicios reales + capacidades `bookable` / `quotable` / `contactOnly`.
- `src/config/booking.ts`: reglas de agenda **DEMO, no confirmadas** (bloques de 60 min, 1 vehículo por bloque, 24 h de anticipación, 30 días, L-V 09:00 a 18:00 solo de prueba).
- `src/config/business.ts`: datos reales del negocio y contactos. Dirección, horario público y email siguen pendientes y ocultos.

## Seguridad (diseño)
- El público no tiene acceso directo a tablas. Escribe vía rutas del servidor con validación + anti-spam (honeypot, límite de frecuencia) usando la service role key (solo servidor).
- Admin: Supabase Auth (enlace al correo), lista de personal en `staff`, RLS en todas las tablas. Sin contraseñas en el código.
- Fotos de cotización: bucket privado, subida con URL firmada, máx. 4 por cotización (validado en servidor y en un trigger).
- Doble reserva: índice único parcial `appointments_one_active_per_slot` + revalidación al enviar.

## Reglas de negocio ya modeladas
- Una solicitud de hora NO es una reserva confirmada: nace `pendiente`. Ocupa la hora hasta que se cancele.
- Estados: pendiente, confirmada, en servicio, completada, cancelada. Rechazar = cancelada.
- Notificaciones V1: solo visibilidad dentro de H&O Admin (contador de solicitudes nuevas). Email/push, después.

## WhatsApp (futuro)
Hoy: elección Diego/Cristóbal y mensaje prellenado. La respuesta automática con menú requiere WhatsApp Business Platform (API, con costo y verificación). Alternativa sin costo: respuestas rápidas y mensaje de bienvenida de la app WhatsApp Business. No hay automatización simulada.

## Cotizar con fotos (Fase D)
Ruta pública `/cotizar` (4 pasos: qué cotizar, fotos, descripción y auto, datos). Muestra solo servicios con `quotable` en `src/config/services.ts`. Máximo 4 fotos (`MAX_QUOTE_PHOTOS`).

- **Fotos en el navegador** (`src/lib/photos.ts`): se validan (tipo y peso máx. 25 MB), se corrige la orientación, se reducen a 1280 px del lado mayor y se guardan como JPEG calidad 0,72 (típicamente 50 a 300 KB). Solo usa `<input type="file">`, `<img>` y `<canvas>`, que funcionan en Safari iPhone, Chrome Android y los navegadores internos de Instagram/WhatsApp.
- **Demo:** las fotos quedan como data URLs dentro de `localStorage` de este navegador. No hay subida remota. El espacio es limitado: si se llena, el envío falla con un mensaje claro y no se pierde nada.
- **Producción (pendiente):** el servidor entrega una URL firmada de subida por foto (bucket privado `quote-photos`); el navegador sube el JPEG ya comprimido y luego envía la cotización con las rutas. El Admin lee con URLs firmadas de lectura. El contrato `HoPublicApi.requestQuote` no cambia.
- **Admin:** `/admin/cotizaciones` (lista con miniaturas) y `/admin/cotizaciones/[id]` (fotos grandes, visor a pantalla completa con flechas y pellizcar para ampliar, llamar, WhatsApp y cambio de estado).
- **Atrás del teléfono:** el flujo usa el historial del navegador; el botón "atrás" vuelve al paso anterior sin perder datos.

## Landing pública (Fase E)
Orden: Hero, "¿Qué necesita tu auto?", Servicios, Antes y después (+ revisiones técnicas), Por qué H&O, [Reseñas], [Preguntas frecuentes], Contacto. Las secciones se unen con un corte diagonal y un hilo dorado (eco de las barras del logo).

- **Un solo punto para Agendar y Cotizar:** `src/components/ActionLink.tsx` + `src/lib/ctas.ts`. Con las reservas encendidas llevan a `/agendar` y `/cotizar` (con `?servicio=...` para entrar con el servicio ya elegido). Apagadas (producción por defecto), Agendar baja al formulario de contacto y Cotizar abre WhatsApp.
- **Servicios:** `src/config/services.ts` decide los botones de cada fila (pedir hora, cotizar, hablar con H&O).
- **¿Qué necesita tu auto?:** `src/config/needs.ts`. Son problemas de la persona, no servicios nuevos; cada uno apunta a un flujo real y se valida contra las capacidades de los servicios (falla en desarrollo si no coincide).
- **Antes y después:** `src/components/BeforeAfter.tsx` (slider táctil y con teclado) y los pares reales en `src/components/Gallery.tsx`. Solo existen Volkswagen y Chevrolet Aveo.
- **Reseñas:** `src/config/reviews.ts`. Vacío = la sección no se muestra. Se llena solo con reseñas reales.
- **Preguntas frecuentes:** solo se muestran con las reservas encendidas, porque describen Agendar y Cotizar.
- **WhatsApp:** mensaje inicial `WHATSAPP_INTRO` ("Hola, mi nombre es "). La respuesta automática con menú de servicios requiere WhatsApp Business Platform (futuro); la web no la simula.
- **Atrás del teléfono:** `src/lib/step-history.ts` lo comparten `/agendar` y `/cotizar`.

## PWA y robustez (Fase F)
- **H&O Admin instalable:** manifiesto en `/admin/manifest.webmanifest` (`src/app/admin/manifest.webmanifest/route.ts`), alcance `/admin`, `display: standalone`, retrato, colores `#020B12`. Iconos en `public/pwa/` generados con `scripts/make-icons.cjs` a partir del sello oficial (`badge.png`, 512 px): 192, 512, maskable 512 (sello al 78% sobre azul marino) y apple-touch 180. El manifiesto solo se enlaza cuando el Admin está activo (modo demo hoy). La landing pública NO es una app.
- **Sin service worker:** no se necesita para instalar y evita cachear datos o páginas por error. No hay modo sin conexión.
- **iPhone:** `viewport-fit=cover`, estado de barra `black-translucent`, márgenes de zona segura arriba (notch/Dynamic Island), abajo y a los lados; la barra inferior respeta el área del gesto de inicio.
- **Instalar en iPhone:** abrir `/admin` en Safari, Compartir, "Agregar a pantalla de inicio". **Android (Chrome):** menú, "Instalar aplicación" o "Agregar a pantalla de inicio".
- **Un solo cuadro de contacto** (`ContactChooserProvider`) para Llamar/WhatsApp en toda la app. Un solo `IntersectionObserver` para las apariciones (`Reveal`).
- **Imágenes:** `next/image` con AVIF/WebP; Hero con `fetchPriority=high` y calidad 55 (`next.config.ts`). Favicon de 64 px para no competir con el Hero.
- **Fallas de la demo:** si el navegador no tiene espacio para guardar, `/agendar`, `/cotizar` y el Admin lo dicen en lenguaje simple (no se pierde nada en silencio). Páginas 404 y de error en español.

## Acceso a H&O Admin con Supabase Auth (Fase G1, modo `live`)
- **Identidad vs. permiso:** Supabase Auth dice quién eres; la tabla `public.staff` dice si entras. No hay lista de correos en variables.
- **Flujo:** `/admin/*` sin sesión muestra `AdminGate` (correo, enlace por correo). El enlace pasa por `/auth/callback`, que crea la sesión (cookies) y redirige a `/admin`. Con sesión, `getAdminAccess()` (`src/lib/auth/staff.ts`) valida el token contra Auth (`getUser()`) y consulta `staff`. Estados: `anon`, `denied`, `staff`, `error`.
- **Capas:** `src/proxy.ts` solo refresca la sesión y fija `noindex`/`no-store` (Next 16 renombró middleware a proxy; no se usa para autorizar). La puerta real está en `src/app/admin/layout.tsx` (servidor) y, para los datos, en RLS (`is_staff()`).
- **Clientes Supabase:** `src/lib/supabase/{client,server,proxy,env}.ts`. El navegador solo usa la clave pública (anon/publishable); la service role (G2) vivirá solo en un módulo de servidor.
- **`AUTH_METHOD`** en `AdminGate.tsx`: `"link"` hoy; `"code"` (6 dígitos) cuando la plantilla de Supabase incluya `{{ .Token }}`.
- **Datos del Admin en live:** aún no conectados (G3). Nunca se lee `localStorage` en live.

## Reservas y disponibilidad LIVE (Fase G2)
- **El navegador público nunca habla con Supabase.** `live-api.ts` llama a `GET /api/availability` y `POST /api/appointments`; esas rutas usan la service role (`src/lib/supabase/service.ts`, `server-only`).
- **Disponibilidad:** `loadLiveAvailability` lee `availability_rules`, `settings`, `time_blocks` y las reservas vigentes, y usa la misma función pura `computeAvailability` que el modo demo. Solo devuelve fechas y horas. Sin reglas/parámetros, la agenda queda cerrada.
- **Doble reserva:** la API revisa la disponibilidad y luego llama a la función SQL `create_appointment_request`, que inserta cliente, vehículo y cita en una transacción; el índice único `appointments_one_active_per_slot` decide si dos personas envían a la vez. Un trigger impide reservar en horas bloqueadas.
- **Datos no confiables:** el servidor valida forma, tipos y largos (`src/lib/server/appointments.ts` + `src/lib/validation.ts`), aplica honeypot y tope de 8 KB, y la base impone CHECK (teléfono solo dígitos, patente, largos). Un teléfono o patente ya conocidos no se sobrescriben.
- **Aún no hay** límite de frecuencia por IP (G5), Admin con datos reales (G3) ni cotizaciones/fotos (G4).

## Admin con datos reales (Fase G3)
- **Quién manda es RLS.** El Admin lee y escribe desde el navegador con la sesión del staff (clave anon + JWT). No hay service role en el navegador. Las pantallas siguen dependiendo solo de `useAdminData()` y `adminApi` (`src/lib/data/use-admin.ts`); en live se conectan a `live-admin.ts`, en demo a localStorage.
- **Lectura compartida y refresco:** una sola consulta (reservas con cliente y vehículo, bloqueos, cotizaciones, reglas) alimenta todas las pantallas; se refresca al volver a la pestaña y cada 30 s.
- **Reglas de agenda:** el Admin usa las reglas de la base (no las de `src/config/booking.ts`, que son solo demo) para dibujar la agenda y validar "Cambiar hora".
- **Doble reserva y bloqueos en el Admin:** la validación del cliente da mensajes claros, pero el índice único y el trigger de horas bloqueadas de la base son la última barrera (probado).

## Cotizaciones con fotos privadas (Fase G4)
- **Bucket privado `quote-photos`, sin URLs públicas.** El cliente sube con URLs firmadas de subida (una por foto, ruta fija) y el Admin lee con URLs firmadas de lectura de 1 hora generadas con su propia sesión de staff.
- **Nada existe hasta el final:** `/api/quotes/uploads` solo emite URLs; `/api/quotes` verifica los archivos (JPEG real, no el tipo declarado) y crea la cotización con sus fotos en una transacción (`create_quote_request`). Cualquier falla borra las fotos subidas; las subidas abandonadas las elimina `cleanupOrphanUploads`.
- **Tres barreras para el máximo de 4 fotos:** servidor, función SQL y trigger de la base.
- **Admin:** la lectura trae `quote_photos` y firma las URLs (memoria del navegador, renovadas antes de vencer, olvidadas al cerrar sesión). Las pantallas no cambiaron: reciben `photos: string[]`.

## Límite de frecuencia y cabeceras (Fase G5.1)
- **Por IP, hasheada y atómica.** Cada ruta pública llama a `enforceRateLimit` (`src/lib/server/rate-limit.ts`) antes de leer el cuerpo; el conteo ocurre en la base con `rate_limit_hit` (ventana fija, `INSERT ... ON CONFLICT`), por lo que ráfagas simultáneas se cuentan exactamente. La clave es `<ruta>:<ventana>:<HMAC de la IP con RATE_LIMIT_SALT>`: la base nunca ve una IP.
- **La IP confiable es la que fija la plataforma** (`x-nf-client-connection-ip`); `x-forwarded-for` se ignora. Si no se puede limitar, la petición pasa y se registra (falla abierta), porque la base mantiene sus propias barreras (índice único de reservas, topes por teléfono, máximo de fotos).
- **Capas de defensa de las rutas públicas:** origen, límite por IP, tope de 8 KB, validación estricta, honeypot, topes por teléfono, y restricciones en la base.
- **Cabeceras de seguridad y CSP de bajo riesgo** en `next.config.ts`; `/api/availability` con caché de 15 s en la CDN.

## Limpieza programada (Fase G5.2)
- **Una ruta, un secreto, una función programada.** `netlify/functions/cleanup.mts` (diaria; Netlify la ejecuta solo en producción) llama a `POST /api/cron/cleanup` con `CRON_SECRET`. La ruta ejecuta `runCleanup`: huérfanos de más de 24 h y contadores vencidos. Nada de lo que decide qué borrar se basa en una consulta que pueda fallar en silencio: cualquier error de listado o de consulta ABORTA antes de borrar.
- **Conservador por diseño:** una carpeta se borra solo si no tiene cotización ni filas de `quote_photos`, con fechas confiables y más de 24 h; se vuelve a verificar justo antes de borrar. El envío de una cotización rechaza fotos de más de 23 h, así no hay carrera entre "enviar" y "limpiar". No hay eliminación automática de cotizaciones ni de sus fotos reales (política de retención pendiente).
- **Datos TEST:** el procedimiento para limpiarlos (SQL con guardas + script de archivos con ensayo) está preparado y no se ejecuta solo (`scripts/ops/`).

## Acceso con PIN personal (reemplaza el enlace por correo)
H&O Admin entra con un PIN de 8 dígitos por persona: se verifica en el servidor (`/api/admin/login`), abre una sesión real de Supabase y mantiene `staff` + RLS como puerta de permisos. Detalle, seguridad y procedimiento de creación/cambio/revocación en `docs/ADMIN_PIN.md`. Migración: `0007_staff_pin.sql`.
## Agenda de Atenciones (solo Admin)
- **Qué es:** una atención es el día y la hora en que el cliente será atendido, creada a mano desde una cotización ("Agendar atención"). No es la fecha de la cotización ni una reserva pública. La web pública no la conoce.
- **Base de datos:** `supabase/migrations/0007_attentions.sql` (tabla `attentions`, enum `attention_status`, RLS solo `is_staff()`: el personal lee, crea y modifica; no puede borrar). `start_at`/`end_at` son `timestamptz` (UTC); se muestran en `America/Santiago` (`src/lib/attention-time.ts`, maneja horario de verano). Una sola atención vigente por cotización (índice único parcial); varias a la misma hora están permitidas. Cancelar conserva la fila; la FK a `quotes` es `RESTRICT`: no se puede borrar una cotización con atenciones sin borrar antes sus atenciones (el SQL de limpieza TEST lo hace a propósito). Se ejecuta a mano en el SQL Editor, requiere solo 0001 (no depende de 0006); mientras no exista, el Admin lo avisa y el resto funciona igual.
- **Código:** lógica pura en `src/lib/attentions.ts`; datos en `live-admin.ts` / `demo-admin.ts` (`createAttention`, `updateAttention`, `setAttentionStatus`, con control de concurrencia por `updated_at`); pantallas en `src/components/admin/` (`AgendaTabs`, `AttentionsCalendar`, `AttentionDetail`, `ScheduleAttentionSheet`, `UpcomingAttentions`). La pestaña "Horas de reserva" es la agenda por bloques de siempre, sin cambios.
- **Sincronización:** el mismo refresco de 30 s / al volver a la pestaña del resto del Admin. Si otra sesión cambió una atención, el guardado falla con un aviso en vez de pisarla.
- **Pruebas:** `npm run qa -- attentions` (lógica, horario de verano, API demo) y `npm run qa -- sql-local` (migración 0007, RLS, unicidad, historial protegido). Contra Supabase real: `npm run qa -- attentions-live --allow-writes --allow-auth-links` (solo tras aplicar 0007).

## Tareas y notificaciones internas (solo Admin, Fase 1)
- **Qué es:** `/admin/tareas` (Mis tareas, Lista, Tablero, Calendario). Una tarea puede ser independiente o estar vinculada a una cotización y/o atención, tiene responsables (varios), fecha y hora opcional, dirección, prioridad, estado (pendiente, en proceso, completada, cancelada) y recordatorios (24 h antes, 1 h antes, al momento). Las tareas con fecha también aparecen en la Agenda con otro estilo (trazo punteado, icono de check). La campanita del encabezado muestra las notificaciones no leídas (persisten en la base).
- **Base de datos:** `supabase/migrations/0008_tasks.sql` (tablas `tasks`, `task_assignees`, `notifications`; columna `staff.role`; funciones `create_task`, `set_task_assignees`, `generate_task_reminders`). Se ejecuta a mano en el SQL Editor; requiere 0001 y 0007. Mientras no exista, el Admin lo avisa y el resto funciona igual.
- **Autorización (RLS):** `staff.role` = `owner` | `worker` (los existentes quedan `owner`; los nuevos nacen `worker`). Una tarea la ven un owner, quien la creó o quien está asignado. Un asignado que no es creador ni owner solo puede cambiar el estado (lo impone un trigger). Nadie borra tareas ni notificaciones desde el cliente. Cada persona ve y marca como leídas solo sus notificaciones (permiso de UPDATE solo sobre `read_at`); las crean únicamente triggers y funciones del servidor. Las funciones de apoyo son `SECURITY DEFINER` para evitar recursión de RLS.
- **Recordatorios idempotentes:** `generate_task_reminders()` (solo `service_role`) inserta con clave única (persona, tarea, offset, hora); correrla dos veces o en paralelo no duplica. No genera avisos "del pasado" (anteriores a la creación, a la reprogramación o a la asignación) ni de tareas vencidas hace más de 2 h. Las llama `POST /api/cron/task-reminders` (protegida con `CRON_SECRET`, igual que la limpieza) desde la función programada `netlify/functions/task-reminders.mts` (cada minuto; Netlify solo la ejecuta en producción).
- **Demo:** los recordatorios se generan en el navegador (`computeReminders` en `src/lib/tasks.ts`, espejo del SQL, contrastado en las pruebas).
- **Pruebas:** `npm run qa -- tasks` (lógica y API demo), `npm run qa -- sql-local` (RLS, roles, recordatorios, atomicidad) y, contra Supabase real y solo tras aplicar 0008, `npm run qa -- tasks-live --allow-writes --allow-auth-links` (usa `QA_STAFF_EMAIL`, y opcionalmente `QA_STAFF_EMAIL_2`).
- **Fase 2 (pendiente):** push web real (`0009_push.sql`, `sw.js`, `web-push`, claves VAPID).
