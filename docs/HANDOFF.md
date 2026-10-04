# H&O Motors: HANDOFF (leer primero en cada chat nuevo)

Última actualización: 2026-10-04. Mantener este archivo al día al cerrar cada tarea.

## Reglas de trabajo
- Rama: **`v1-operativa`**. No tocar `main` (línea base de producción `4fe9f73`), **no tocar `netlify.toml`**, no hacer push ni merge sin orden explícita del Founder.
- Leer antes de programar: `AGENTS.md`/`CLAUDE.md` (este Next.js 16 tiene cambios; leer `node_modules/next/dist/docs/` antes de escribir código), `docs/ARCHITECTURE.md`, `docs/SUPABASE_SETUP.md`.
- Nunca escribir secretos en archivos versionados ni pedirlos en el chat. Solo `.env.local` (ignorado por git) y variables de Netlify.
- No ejecutar nada remoto en Supabase; el Founder corre el SQL a mano.
- Idioma del producto y del Founder: español de Chile.

## Estado verificado (2026-10-04)
- 6 commits sobre `main` (Fases A a F). `origin` solo tiene `main`; la rama aún no está subida.
- **Línea base:** `npm run lint` OK, `npx tsc --noEmit` OK, `npm run build` OK (14 rutas). Nota: `.next/` tenía duplicados tipo "xxx 2.ts" que corrompían la caché de Turbopack; se borró `.next` (regenerable) y el build pasó. Si reaparece "Failed to open database", borrar `.next`.
- `AGENTS.md` y `CLAUDE.md` siguen sin commitear (los regenera `next dev`).

## Terminado (modo demo, localStorage)
A: arquitectura y capa de datos. B: `/agendar`. C: H&O Admin (Hoy, Agenda, Cotizaciones, Clientes, solicitud). D: `/cotizar` con hasta 4 fotos. E: landing y CTAs. F: PWA del Admin, accesibilidad, rendimiento. Detalle en `docs/ARCHITECTURE.md`. Por defecto en producción `NEXT_PUBLIC_HO_MODE=off` (la web pública se ve como hoy).

## Supabase
- **El proyecto "H&O Motors" ya fue creado en Supabase, pero está VACÍO**: sin migraciones, sin Storage, sin Auth configurado, sin usuarios, sin variables en Netlify.
- Migraciones listas en `supabase/migrations/`:
  - `0001_ho_core.sql`: tablas, RLS, triggers. Auditada y corregida el 2026-10-04 (ver abajo). Probada en un Postgres local (PGlite con stubs de `auth`/`storage`); **aún no probada en Supabase real**.
  - `0002_storage.sql`: bucket privado `quote-photos` y política de lectura para personal. Ejecutar después de la 0001.
- Pasos del Founder: `docs/SUPABASE_SETUP.md`.

### Auditoría de `0001_ho_core.sql` (qué se corrigió)
Seguridad: `anon` sin permisos; políticas solo `to authenticated` + `is_staff()`; `is_staff()` sin acceso de anon; `staff` de solo lectura por API. Doble reserva: índice único parcial (se mantiene) + `capacity` fijada en 1 (antes permitía >1 y el índice lo contradecía) + trigger que impide reservar en horas/días bloqueados. Bloqueos: antes se podían duplicar "día completo" (NULL en unique); ahora hay dos índices únicos parciales. Clientes: `phone` solo dígitos y único (antes duplicados posibles). Cotizaciones: marca/modelo/patente se guardan en la propia cotización (antes se perdían si no había patente). Fotos: trigger con bloqueo de fila (antes dos inserciones simultáneas podían pasar de 4), `storage_path` validado y único. Tracking: `token_hash` debe ser SHA-256 hex. Además: límites de largo, CHECK de email, índices en claves foráneas, `work_done`/`km` en `appointments`, `search_path` fijo en funciones, migración transaccional, `pgcrypto` eliminado (innecesario).
Límites conocidos (no se resuelven en SQL): el índice único solo detecta mismo `slot_time` exacto; que la hora sea válida según reglas y anticipación lo valida el servidor. No hay registro de auditoría de cambios de estado. Un cliente no se puede borrar mientras tenga citas/cotizaciones (FK sin cascada, a propósito). Una patente pertenece a un solo cliente (`unique(plate)`): si cambia de dueño, el servidor actualiza `customer_id`.

## Falta (orden recomendado)
1. **Founder:** ejecutar `0001` y `0002`, configurar Auth y crear `staff` (ver `SUPABASE_SETUP.md`); crear `.env.local` con las variables.
2. **Fase G (backend live), no iniciada:** dependencia `@supabase/supabase-js` (+ `@supabase/ssr`); leer los docs de Next.js en `node_modules`; rutas `/api/*` (disponibilidad, solicitud de hora, cotización, URL firmada de subida de fotos) con validación compartida (`src/lib/validation.ts`), honeypot y límite de frecuencia; cliente `live` detrás de `getPublicApi()`; Admin con Supabase Auth y `ADMIN_ALLOWED_EMAILS`; `noindex` en `/admin`; implementación Supabase de `HoAdminApi`. Pruebas locales con `NEXT_PUBLIC_HO_MODE=live`.
3. Datos reales pendientes de H&O: horarios y reglas de agenda, correos de Diego y Cristóbal, dirección, horario público, email.
4. Después: notificaciones por email/push, tracking por enlace privado, historial del vehículo en el Admin, WhatsApp Business Platform (opcional, con costo).

## Variables
Públicas (browser-safe): `NEXT_PUBLIC_HO_MODE`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (clave publishable/anon).
Secretas/solo servidor: `SUPABASE_SERVICE_ROLE_KEY` (clave secret), `ADMIN_ALLOWED_EMAILS`.
Nombres en `.env.example`; valores nunca en git.
