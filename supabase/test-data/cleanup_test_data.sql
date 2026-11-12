-- ============================================================================
-- LIMPIEZA DE DATOS TEST  ·  DESTRUCTIVO  ·  NO SE HA EJECUTADO
-- ============================================================================
-- Propósito: dejar el negocio sin los datos de prueba ANTES de entregar H&O Admin a Diego y Cristóbal.
--
-- Qué BORRA (solo lo creado ANTES de la fecha de corte que tú escribes):
--   reservas, cotizaciones (y sus filas de fotos), clientes, vehículos, bloqueos de agenda, historial de servicio,
--   enlaces de seguimiento y contadores de límite de frecuencia.
-- Qué NO toca, nunca: personal (staff), reglas de agenda (availability_rules), ajustes (settings), estructura de tablas,
--   funciones, políticas de seguridad ni el bucket de fotos.
--   (Las reglas TEST de la agenda se reemplazan aparte por las reglas reales de H&O cuando las confirmen.)
-- Los ARCHIVOS de fotos del bucket se limpian con scripts/ops/cleanup-test-storage.mjs, DESPUÉS de este SQL.
--
-- Seguridad incorporada:
--   * No hace nada si no cambias a mano v_confirm y v_before (dos acciones deliberadas).
--   * La fecha de corte no puede estar en el futuro: así lo que se cree desde el lanzamiento (datos REALES) queda a salvo.
--   * Todo corre en una sola transacción: si algo falla (p. ej. una reserva REAL nueva que apunta a un cliente viejo,
--     lo que viola una clave foránea) se revierte COMPLETO y no se borra nada.
--
-- Cómo usarlo (cuando decidas entregar el sistema):
--   1) Abre SQL Editor, pega este archivo.
--   2) Cambia v_confirm a 'BORRAR-DATOS-TEST' y v_before a la hora exacta del lanzamiento, por ejemplo
--      '2026-10-20 09:00:00-03'. Todo lo anterior a esa hora se considera TEST.
--   3) Ejecuta. Al final, la consulta de verificación muestra cuántas filas quedan en cada tabla.
-- ============================================================================

begin;

do $$
declare
  v_before  timestamptz := null;   -- <-- EDITAR: hora de corte (lo anterior es TEST)
  v_confirm text        := 'NO';   -- <-- EDITAR: escribir exactamente BORRAR-DATOS-TEST

  n_track int; n_hist int; n_photo int; n_appt int; n_quote int; n_block int; n_veh int; n_cust int; n_rate int;
begin
  if v_confirm is distinct from 'BORRAR-DATOS-TEST' then
    raise exception 'Cancelado: para ejecutar, cambia v_confirm a BORRAR-DATOS-TEST. No se borró nada.';
  end if;
  if v_before is null then
    raise exception 'Cancelado: escribe en v_before la fecha y hora de corte (lo anterior es TEST). No se borró nada.';
  end if;
  if v_before > now() then
    raise exception 'Cancelado: la fecha de corte no puede estar en el futuro. No se borró nada.';
  end if;

  -- Orden pensado para las claves foráneas (hijos antes que padres).
  delete from tracking_links          where created_at < v_before;  get diagnostics n_track = row_count;
  delete from vehicle_service_history where created_at < v_before;  get diagnostics n_hist  = row_count;
  delete from quote_photos            where created_at < v_before;  get diagnostics n_photo = row_count;
  delete from appointments            where created_at < v_before;  get diagnostics n_appt  = row_count;
  -- Agenda de Atenciones (0007): su FK a quotes es RESTRICT a propósito; aquí se borran SOLO las atenciones de cotizaciones TEST
  -- (anteriores al corte). Si 0007 no está aplicada, se omite.
  if to_regclass('public.attentions') is not null then
    execute 'delete from attentions where quote_id in (select id from quotes where created_at < $1)' using v_before;
  end if;
  delete from quotes                  where created_at < v_before;  get diagnostics n_quote = row_count;
  delete from time_blocks             where created_at < v_before;  get diagnostics n_block = row_count;
  delete from vehicles                where created_at < v_before;  get diagnostics n_veh   = row_count;
  delete from customers               where created_at < v_before;  get diagnostics n_cust  = row_count;
  delete from rate_limits             where window_start < v_before; get diagnostics n_rate = row_count;

  raise notice 'Borrado antes de %: reservas %, cotizaciones %, fotos(filas) %, bloqueos %, clientes %, vehiculos %, historial %, seguimiento %, contadores %',
    v_before, n_appt, n_quote, n_photo, n_block, n_cust, n_veh, n_hist, n_track, n_rate;
end $$;

commit;

-- Verificación (esto SOLO lee): lo que queda en cada tabla.
select 'appointments' as tabla, count(*) as filas from appointments
union all select 'quotes', count(*) from quotes
union all select 'quote_photos', count(*) from quote_photos
union all select 'customers', count(*) from customers
union all select 'vehicles', count(*) from vehicles
union all select 'time_blocks', count(*) from time_blocks
union all select 'vehicle_service_history', count(*) from vehicle_service_history
union all select 'tracking_links', count(*) from tracking_links
union all select 'rate_limits', count(*) from rate_limits
union all select 'staff (NO se toca)', count(*) from staff
union all select 'availability_rules (NO se toca)', count(*) from availability_rules
union all select 'settings (NO se toca)', count(*) from settings
order by 1;
