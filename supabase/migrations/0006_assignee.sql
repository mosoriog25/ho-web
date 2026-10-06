-- H&O: responsable del trabajo (quién está a cargo: Diego o Cristóbal).
-- ESTADO: escrita, NO ejecutada en Supabase. La ejecuta el Founder a mano en el SQL Editor, después de 0001 a 0005.
-- Segura y reversible: solo agrega una columna opcional y una política de lectura; no toca ni borra datos existentes.
--
-- * appointments.assigned_to -> staff(user_id). NULL = sin responsable. Si se borra al staff, queda NULL (on delete set null).
-- * Hasta ahora `staff` solo permitía ver la fila propia (staff_self). Para que Diego pueda asignar a Cristóbal (y al revés)
--   el personal debe poder LEER la lista de `staff` (solo lectura: id y nombre). Escribir `staff` sigue sin tener política.
-- * Asignar usa la política existente staff_all_appts (UPDATE solo si is_staff()); el público (anon) no tiene acceso.
--
-- REVERSA (si hiciera falta):
--   drop policy if exists staff_read_team on staff;
--   alter table appointments drop column if exists assigned_to;

begin;

alter table appointments add column if not exists assigned_to uuid references staff(user_id) on delete set null;
create index if not exists appointments_assigned_idx on appointments (assigned_to);

drop policy if exists staff_read_team on staff;
create policy staff_read_team on staff for select to authenticated using (is_staff());

commit;
