-- ============================================================================
-- DATOS DE PRUEBA (TEST). REGLAS DE AGENDA NO CONFIRMADAS POR H&O.
-- ============================================================================
-- Son valores provisorios aprobados SOLO para validar la Fase G2. NO son el horario
-- de atención de H&O y NUNCA deben mostrarse al público como tal.
-- Antes de abrir el sistema a Diego y Cristóbal se reemplazan por las reglas reales
-- (o se limpian junto con el resto de los datos TEST).
--
-- TEST: lunes a viernes 09:00 a 18:00, bloques de 60 minutos, capacidad 1,
--       anticipación mínima 24 horas, horizonte 30 días.
--
-- Idempotente y no destructivo: solo inserta reglas si la tabla está vacía y deja el
-- estado marcado en `settings` (clave availability_status).

begin;

insert into availability_rules (weekday, open_time, close_time, slot_minutes, capacity)
select d, '09:00', '18:00', 60, 1
from generate_series(1, 5) as d
where not exists (select 1 from availability_rules);

insert into settings (key, value) values
  ('min_advance_hours', '24'::jsonb),
  ('horizon_days',      '30'::jsonb),
  ('availability_status',
   '{"confirmed_by_business": false, "label": "TEST", "note": "Reglas de prueba G2. NO son el horario real de H&O."}'::jsonb)
on conflict (key) do update set value = excluded.value;

commit;
