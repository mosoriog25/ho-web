-- H&O G4: creación ATÓMICA de una cotización (cliente + vehículo opcional + cotización + fotos en una transacción).
-- Ejecutar DESPUÉS de 0001, 0002 y 0003. Idempotente (create or replace).
--
-- Mismo criterio que create_appointment_request (0003):
--  * Si algo falla (p. ej. 5 fotos), se revierte TODO: no queda una cotización a medias ni datos personales sueltos.
--  * Solo la service role (servidor de Next.js) puede ejecutarla. anon y authenticated NO.
--  * Un teléfono o patente ya conocidos no se sobrescriben (los datos vienen de un formulario público).
--
-- Fotos: el servidor ya verificó que cada archivo existe en el bucket privado `quote-photos` y es un JPEG válido.
-- Aquí se exige además que cada ruta pertenezca a ESTA cotización (quotes/<id>/...) y se respeta el máximo de 4
-- (también lo impone el trigger quote_photos_max4 de 0001).
--
-- Errores que el servidor traduce:
--  * 23505 constraint `quotes_code_key`  -> código repetido, reintentar con otro
--  * P0001 'too_many_active'             -> el cliente ya tiene demasiadas cotizaciones abiertas
--  * P0001 'too_many_photos'             -> más de 4 fotos
--  * P0001 'invalid_photo_path'          -> una ruta no pertenece a esta cotización

create or replace function create_quote_request(
  p_quote_id    uuid,
  p_code        text,
  p_service_id  text,
  p_name        text,
  p_phone       text,
  p_plate       text,
  p_brand       text,
  p_model       text,
  p_description text,
  p_paths       text[]
) returns text
language plpgsql
set search_path = public, pg_temp
as $$
declare
  c_max_open constant int := 5;   -- límite anti-abuso (no es una regla de negocio de H&O); ajustable aquí
  v_customer uuid;
  v_vehicle  uuid;
  v_open     int;
  v_path     text;
  v_plate    text := nullif(p_plate, '');
begin
  if coalesce(array_length(p_paths, 1), 0) > 4 then
    raise exception 'too_many_photos' using errcode = 'P0001';
  end if;

  insert into customers (name, phone)
  values (p_name, p_phone)
  on conflict (phone) do update set name = customers.name   -- no se sobrescribe el nombre
  returning id into v_customer;

  select count(*) into v_open
  from quotes
  where customer_id = v_customer and status in ('nueva', 'en_revision');
  if v_open >= c_max_open then
    raise exception 'too_many_active' using errcode = 'P0001';
  end if;

  if v_plate is not null then
    insert into vehicles (customer_id, plate, brand, model)
    values (v_customer, v_plate, p_brand, p_model)
    on conflict (plate) do update
      set customer_id = coalesce(vehicles.customer_id, excluded.customer_id)
    returning id into v_vehicle;
  end if;

  insert into quotes (id, code, service_id, customer_id, vehicle_id, vehicle_brand, vehicle_model, vehicle_plate, description)
  values (p_quote_id, p_code, p_service_id, v_customer, v_vehicle, p_brand, p_model, v_plate, p_description);

  foreach v_path in array coalesce(p_paths, '{}'::text[]) loop
    if v_path not like 'quotes/' || p_quote_id::text || '/%' then
      raise exception 'invalid_photo_path' using errcode = 'P0001';
    end if;
    insert into quote_photos (quote_id, storage_path) values (p_quote_id, v_path);
  end loop;

  return p_code;
end $$;

revoke all on function create_quote_request(uuid, text, text, text, text, text, text, text, text, text[])
  from public, anon, authenticated;
grant execute on function create_quote_request(uuid, text, text, text, text, text, text, text, text, text[])
  to service_role;
