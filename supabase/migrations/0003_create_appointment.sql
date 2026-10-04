-- H&O G2: creación ATÓMICA de una solicitud de hora (cliente + vehículo + cita en una sola transacción).
-- Ejecutar DESPUÉS de 0001 y 0002. Idempotente (create or replace).
--
-- Por qué una función y no tres inserciones desde el servidor:
--  * Si la hora ya fue tomada, se revierte TODO: no quedan clientes ni vehículos huérfanos con datos
--    personales de alguien que no llegó a reservar.
--  * La doble reserva la decide la base de datos (índice único `appointments_one_active_per_slot`):
--    si dos personas envían a la vez, una gana y la otra recibe error 23505.
--
-- Seguridad: solo puede ejecutarla la service role (servidor de Next.js). anon y authenticated NO.
--
-- Reglas de no-sobrescritura (los datos vienen de un formulario público, no son confiables):
--  * Un teléfono ya conocido conserva su nombre; solo se completa el correo si faltaba.
--  * Una patente ya conocida conserva su dueño, marca y modelo; solo se completa el año si faltaba.
--
-- Errores que el servidor traduce a mensajes comprensibles:
--  * 23505 con constraint `appointments_one_active_per_slot`  -> hora tomada
--  * 23505 con constraint `appointments_code_key`              -> código repetido, reintentar con otro
--  * P0001 'Hora bloqueada'                                    -> la hora está bloqueada (trigger de 0001)
--  * P0001 'too_many_active'                                   -> el cliente ya tiene demasiadas solicitudes vigentes

create or replace function create_appointment_request(
  p_code      text,
  p_service_id text,
  p_name      text,
  p_phone     text,
  p_email     text,
  p_plate     text,
  p_brand     text,
  p_model     text,
  p_year      int,
  p_slot_date date,
  p_slot_time time,
  p_comment   text
) returns text
language plpgsql
set search_path = public, pg_temp
as $$
declare
  c_max_active constant int := 3;   -- límite anti-abuso (no es una regla de negocio de H&O); ajustable aquí
  v_customer uuid;
  v_vehicle  uuid;
  v_active   int;
begin
  insert into customers (name, phone, email)
  values (p_name, p_phone, nullif(p_email, ''))
  on conflict (phone) do update set email = coalesce(customers.email, excluded.email)
  returning id into v_customer;

  select count(*) into v_active
  from appointments
  where customer_id = v_customer
    and status in ('pendiente', 'confirmada', 'en_servicio')
    and slot_date >= (now() at time zone 'America/Santiago')::date;
  if v_active >= c_max_active then
    raise exception 'too_many_active' using errcode = 'P0001';
  end if;

  insert into vehicles (customer_id, plate, brand, model, year)
  values (v_customer, p_plate, p_brand, p_model, p_year)
  on conflict (plate) do update
    set year = coalesce(vehicles.year, excluded.year),
        customer_id = coalesce(vehicles.customer_id, excluded.customer_id)
  returning id into v_vehicle;

  insert into appointments (code, service_id, customer_id, vehicle_id, slot_date, slot_time, comment)
  values (p_code, p_service_id, v_customer, v_vehicle, p_slot_date, p_slot_time, nullif(p_comment, ''));

  return p_code;
end $$;

revoke all on function create_appointment_request(text, text, text, text, text, text, text, text, int, date, time, text)
  from public, anon, authenticated;
grant execute on function create_appointment_request(text, text, text, text, text, text, text, text, int, date, time, text)
  to service_role;
