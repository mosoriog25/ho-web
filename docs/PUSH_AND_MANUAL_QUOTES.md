# Cotizaciones manuales y avisos push (H&O Admin)

## Cómo registrar una cotización manual
1. H&O Admin → **Cotizaciones** → botón naranja **Agregar cotización**.
2. Busca un cliente que ya exista (nombre, teléfono o patente) o escribe uno nuevo. **Solo nombre y teléfono son obligatorios.** El teléfono identifica al cliente: si ya existe, la cotización se guarda en su ficha (no se duplica ni se pisa su nombre).
3. Completa lo que sepas: auto (patente, marca, modelo, año), servicio (o «Otro / por definir»), descripción, hasta 4 fotos, cómo llegó (WhatsApp, Teléfono, Presencial, Otro), responsable, monto estimado en pesos y notas internas.
4. **Guardar cotización.** No se envía ningún mensaje al cliente. Un doble toque o un reintento no crea otra (el formulario envía un id único por intento).
5. Aparece en la misma lista y detalle que las de la web, con la etiqueta «Manual · WhatsApp», quién la registró, responsable, monto y notas. Desde el detalle: **Completar o corregir datos** (si cambias el teléfono, la cotización pasa al cliente de ese número). Las fotos solo se agregan al crear.

## Cómo activar las notificaciones (Diego, Cristóbal, Martin)
Cada persona, en cada teléfono: abrir H&O Admin → tocar su nombre (arriba) → **Opciones** → **Activar notificaciones** (también aparece una barra «Activar notificaciones» bajo la cabecera; «Ahora no» la oculta).
- **iPhone/iPad (iOS 16.4 o más):** los avisos solo funcionan con H&O Admin **en la pantalla de inicio**: abrir `homotors.cl/admin` en Safari → Compartir → «Agregar a pantalla de inicio» → abrir desde el ícono, entrar con el PIN y activar. Si se negó el permiso: Ajustes → Notificaciones → H&O Admin.
- **Android:** Chrome, Edge, Firefox o Samsung Internet; no hace falta instalar. Evitar el navegador interno de WhatsApp/Instagram. Si se negó: candado junto a la dirección → Permisos → Notificaciones.
- **Probar:** «Enviar aviso de prueba» manda un aviso genérico a los dispositivos de esa persona. **Desactivar** quita solo ese dispositivo; los otros se pueden quitar desde la lista.
- Cerrar sesión en un dispositivo lo desactiva. Revocar el PIN de alguien (o quitarlo de `staff`) borra sus dispositivos en la base.

Avisos: «nueva cotizacion, aweonao» (título para cotizaciones web y manuales; cuerpo «Toca para verla.») y «Nueva solicitud de servicio en H&O». Sin nombres, teléfonos ni patentes. Al tocarlos se abre el detalle; sin sesión se pide el PIN y, al entrar, queda en ese mismo detalle. Los avisos de cotizaciones manuales llegan también a quien las registró (en sus otros dispositivos y en el mismo).

## Diseño
- **Web Push estándar (VAPID) con la librería `web-push`**, sin proveedor externo ni costo: los servicios push de Apple, Google y Mozilla son gratuitos. Un proveedor (OneSignal, etc.) agregaría costo/datos de terceros sin necesidad.
- **Bandeja de eventos en la base:** un trigger crea un `push_events` (único por cotización o solicitud) en la MISMA transacción del guardado, para web y manuales. Tras guardar, la ruta llama a `dispatchPush` con `after()`; si el envío falla, la cotización/solicitud ya está guardada y el evento sigue pendiente. Reintentos con espera creciente (30 s, 2 min, 10 min, 30 min, 2 h; máx. 6; caduca a las 12 h). Cada (evento, dispositivo) se envía una sola vez. 404/410 elimina el dispositivo.
- **Barrido de reintentos:** además de reintentar en la siguiente visita de cualquier persona al Admin, `vercel.json` programa `/api/cron/push` una vez al día (el plan Hobby no permite más). Para reintentos por minuto: plan Pro con `* * * * *`, o `pg_cron` + `pg_net` llamando con `Authorization: Bearer $CRON_SECRET`.
- **Elegibles:** dispositivos de personas en `staff` con PIN activo, creados antes del evento (sin avisos retroactivos).
- **Seguridad:** RLS en las tres tablas (la persona solo lee sus dispositivos, sin claves; nada se escribe desde el navegador). Rutas `/api/admin/*` exigen sesión de personal y mismo origen; crear/editar cotizaciones usa funciones SQL `security invoker` que vuelven a exigir `is_staff()`. La clave privada VAPID solo vive en variables de entorno del servidor. El service worker sigue sin cachear nada: solo `push`, `notificationclick` y la página sin conexión.

## Puesta en marcha (una vez, manual)
1. **Supabase → SQL Editor:** ejecutar `supabase/migrations/0008_manual_quotes_push.sql` (después de 0001–0007). Es aditiva y compatible con el código anterior; ejecutarla ANTES de publicar.
2. **Vercel → ho-web → Settings → Environment Variables (Production):** `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (secreta), `VAPID_SUBJECT` (`mailto:…`). Generar el par: `node -e "console.log(require('web-push').generateVAPIDKeys())"`. `CRON_SECRET` ya existe. Redeploy.
3. Publicar la rama (`codex/vercel-migration`) y probar en teléfonos reales (ver abajo).

## Qué está probado y qué no
- **Probado localmente / simulado:** validación; migración 0008 sobre una base con datos (PGlite); idempotencia (doble toque/reintento); cliente existente/nuevo; datos incompletos; permisos y RLS; eventos web, manuales y de solicitudes; sin evento si el guardado falla; despachador con emisor simulado (varios dispositivos y personas, reintentos, 404/410, tope de intentos, revocación, sin retroactivos, sin VAPID); formulario en demo (móvil y escritorio); `tsc`, `eslint`, `next build`. Suite: `npm run qa -- manual-push` (requiere `npm i --no-save @electric-sql/pglite`).
- **NO probado (requiere Supabase/Vercel reales y teléfonos):** ejecución de 0008 en Supabase real, rutas `/api/admin/*` con una sesión real, envío real a Apple/Google, **recepción en iPhone y Android**, y apertura del detalle desde el aviso con y sin sesión. No se declara que las notificaciones funcionen en teléfonos hasta comprobarlo.

# Seguimiento de cotizaciones (confirmar y quién respondió)

- **Flujo:** nueva → en revisión → **respondida** → **confirmada**. Confirmar no es responder: se guardan aparte quién respondió (`responded_by_name`, `responded_at`) y quién confirmó (`confirmed_by_name`, `confirmed_at`). Se puede responder desde «nueva» o «en revisión»; confirmar solo desde «respondida».
- **Quién:** sale de la sesión (`auth.uid()` → `staff.display_name`), nunca se elige a mano. Los datos guardan el nombre completo; la pantalla muestra el primer nombre («Respondida por Diego», «Confirmada por Cristóbal»). Se ven en la tarjeta, en el detalle y en Seguimiento, con fecha.
- **Seguimiento:** Cotizaciones → botón «Seguimiento» (`/admin/cotizaciones/seguimiento`). Pestañas Todas / Diego / Cristóbal / Sin responder; filtro por estado; abre el detalle. Diego y Cristóbal = quien RESPONDIÓ (no la persona asignada). «Sin responder» = nueva o en revisión. Incluye web y manuales.
- **Antiguas:** las cotizaciones existentes (incluidas las «respondidas» antes de este cambio) quedan sin persona ni fecha; no se inventa nada. Aparecen en «Todas», no en Diego/Cristóbal.
- **Concurrencia y permisos:** `admin_quote_step()` (SQL, `security invoker`, RLS + `is_staff()`) bloquea la fila y valida el estado: si la otra persona ya respondió/confirmó, devuelve `already`/`conflict` y NO sobrescribe (la pantalla lo avisa). Un trigger rechaza cambiar estado o responsables con un UPDATE directo.
- **Puesta en marcha:** ejecutar `supabase/migrations/0009_quote_tracking.sql` en Supabase (después de 0001–0008). Es aditiva, conserva todos los registros y es compatible con el código anterior (sin ella la lectura cae a las columnas anteriores y las acciones de estado devuelven error). Si el editor se queja del primer `ALTER TYPE`, ejecutarlo solo y luego el resto.
- **Pruebas:** `npm run qa -- quote-tracking` (PGlite: migración sobre datos existentes, Diego y Cristóbal, concurrencia, permisos, pestañas). `admin-e2e` (contra Supabase real) se actualizó para usar los pasos; requiere 0008 y 0009.
