# scripts/ops: procedimientos de operación (NO se ejecutan solos)

Todo lo de esta carpeta es **manual y deliberado**. Ninguno corre en el build, en el servidor ni en una tarea programada.

## Limpieza de datos TEST antes de entregar el sistema
Orden obligatorio (solo cuando el Founder decida entregar H&O Admin a Diego y Cristóbal):

1. **Base de datos:** `supabase/test-data/cleanup_test_data.sql` (se pega en el SQL Editor). Exige editar `v_confirm` y `v_before`.
   Borra reservas, cotizaciones, clientes, vehículos, bloqueos, historial, seguimiento y contadores **creados antes de la hora de corte**.
   No toca `staff`, `availability_rules`, `settings` ni la estructura.
2. **Archivos de fotos:** `scripts/ops/cleanup-test-storage.mjs`. Primero un ensayo (por defecto no borra nada):
   ```bash
   node --env-file=.env.local scripts/ops/cleanup-test-storage.mjs --before 2026-10-20T09:00:00-03:00
   ```
   Para borrar de verdad se necesita `--execute` y `--confirm BORRAR-ARCHIVOS-TEST`. Solo toca carpetas **sin cotización**; por eso va después del SQL.
3. Cargar las reglas reales de agenda y crear las cuentas de Diego y Cristóbal (ver `docs/HANDOFF.md`).

Usa la **misma** hora de corte en los dos pasos: lo creado desde el lanzamiento (datos reales) queda a salvo.

## Qué NO hace la limpieza diaria (`/api/cron/cleanup`)
Solo elimina archivos huérfanos de más de 24 h y contadores de límite de frecuencia vencidos. No borra cotizaciones reales, sus fotos
ni clientes: no hay política de retención aprobada (pendiente de la Privacy Policy).

## PIN de acceso a H&O Admin
`staff-pin.mts` crea, cambia y revoca el PIN personal de cada persona del staff (solo guarda hashes). Procedimiento completo en `docs/ADMIN_PIN.md`.
