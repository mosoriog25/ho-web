-- H&O Admin: cotizaciones registradas a mano + avisos push.
-- Ejecutar DESPUÉS de 0001 a 0007. Idempotente. ADITIVA y compatible con el código anterior: se puede ejecutar ANTES de publicar.
--
-- 1) quotes: origen, quién la registró, responsable, nota interna, monto estimado (CLP) y año del auto. Se relajan los datos del
--    auto y la descripción para poder registrar una consulta real con información incompleta (la web pública sigue validando
--    sus propios mínimos en el servidor).
-- 2) admin_create_quote / admin_update_quote: funciones SECURITY INVOKER. Se ejecutan con la sesión de la persona (RLS) y
--    además exigen is_staff() dentro de la función. anon no puede ejecutarlas. Crear es idempotente por id (doble toque).
-- 3) push_subscriptions / push_events / push_deliveries: suscripciones por dispositivo, bandeja de eventos (outbox, un evento por
--    cotización o solicitud, creado POR LA BASE en la misma transacción que el guardado) y entregas por dispositivo.
--
-- REVERSA:
--   drop trigger if exists quotes_push_event on quotes; drop trigger if exists appointments_push_event on appointments;
--   drop trigger if exists staff_pins_drop_push on staff_pins;
--   drop function if exists enqueue_push_event(), drop_push_on_revoke(), claim_push_events(int,int), push_event_targets(uuid),
--     push_record_delivery(uuid,uuid,boolean,int), push_finish_event(uuid,int), admin_create_quote(...), admin_update_quote(...);
--   drop table if exists push_deliveries, push_events, push_subscriptions;
--   (las columnas nuevas de quotes pueden quedarse; no estorban)

begin;

-- ---------------------------------------------------------------- quotes
alter table quotes add column if not exists source text not null default 'web';
alter table quotes add column if not exists created_by uuid references staff(user_id) on delete set null;
alter table quotes add column if not exists assigned_to uuid references staff(user_id) on delete set null;
alter table quotes add column if not exists internal_note text;
alter table quotes add column if not exists estimated_amount int;
alter table quotes add column if not exists vehicle_year int;

alter table quotes drop constraint if exists quotes_source_check;
alter table quotes add constraint quotes_source_check check (source in ('web','whatsapp','telefono','presencial','otro'));
alter table quotes drop constraint if exists quotes_internal_note_check;
alter table quotes add constraint quotes_internal_note_check check (internal_note is null or length(internal_note) <= 2000);
alter table quotes drop constraint if exists quotes_estimated_amount_check;
alter table quotes add constraint quotes_estimated_amount_check check (estimated_amount is null or estimated_amount between 0 and 999999999);
alter table quotes drop constraint if exists quotes_vehicle_year_check;
alter table quotes add constraint quotes_vehicle_year_check check (vehicle_year is null or vehicle_year between 1950 and 2100);

alter table quotes alter column vehicle_brand drop not null;
alter table quotes alter column vehicle_model drop not null;
alter table quotes drop constraint if exists quotes_vehicle_brand_check;
alter table quotes add constraint quotes_vehicle_brand_check check (vehicle_brand is null or length(vehicle_brand) between 2 and 60);
alter table quotes drop constraint if exists quotes_vehicle_model_check;
alter table quotes add constraint quotes_vehicle_model_check check (vehicle_model is null or length(vehicle_model) between 1 and 60);
alter table quotes drop constraint if exists quotes_description_check;
alter table quotes add constraint quotes_description_check check (length(description) <= 1500);

create index if not exists quotes_assigned_idx on quotes (assigned_to);

-- ---------------------------------------------------------------- registrar una cotización (staff, con su sesión)
create or replace function admin_create_quote(
  p_quote_id    uuid,
  p_code        text,
  p_service_id  text,
  p_name        text,
  p_phone       text,
  p_email       text,
  p_plate       text,
  p_brand       text,
  p_model       text,
  p_year        int,
  p_description text,
  p_source      text,
  p_assigned_to uuid,
  p_note        text,
  p_amount      int,
  p_paths       text[]
) returns table (quote_id uuid, quote_code text, was_created boolean)
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_customer uuid;
  v_vehicle  uuid;
  v_existing text;
  v_rows     int;
  v_path     text;
  v_plate    text := nullif(p_plate, '');
  v_brand    text := nullif(p_brand, '');
  v_model    text := nullif(p_model, '');
begin
  if not is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_source = 'web' then
    raise exception 'invalid_source' using errcode = 'P0001';
  end if;
  if coalesce(array_length(p_paths, 1), 0) > 4 then
    raise exception 'too_many_photos' using errcode = 'P0001';
  end if;

  -- Reintento o doble toque con el mismo id: devuelve la misma cotización, no crea otra.
  select q.code into v_existing from quotes q where q.id = p_quote_id;
  if found then
    return query select p_quote_id, v_existing, false;
    return;
  end if;

  -- Un cliente por teléfono: si ya existe se reutiliza (no se sobrescribe su nombre; solo se completa el correo vacío).
  insert into customers (name, phone, email)
  values (p_name, p_phone, nullif(p_email, ''))
  on conflict (phone) do update set email = coalesce(customers.email, excluded.email)
  returning id into v_customer;

  if v_plate is not null and v_brand is not null and v_model is not null then
    insert into vehicles (customer_id, plate, brand, model, year)
    values (v_customer, v_plate, v_brand, v_model, p_year)
    on conflict (plate) do update
      set customer_id = coalesce(vehicles.customer_id, excluded.customer_id),
          year = coalesce(vehicles.year, excluded.year)
    returning id into v_vehicle;
  end if;

  insert into quotes (id, code, service_id, customer_id, vehicle_id, vehicle_brand, vehicle_model, vehicle_plate, vehicle_year,
                      description, source, created_by, assigned_to, internal_note, estimated_amount)
  values (p_quote_id, p_code, p_service_id, v_customer, v_vehicle, v_brand, v_model, v_plate, p_year,
          coalesce(p_description, ''), p_source, auth.uid(), p_assigned_to, nullif(p_note, ''), p_amount)
  on conflict (id) do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    -- Otra solicitud con el mismo id ganó la carrera.
    select q.code into v_existing from quotes q where q.id = p_quote_id;
    return query select p_quote_id, v_existing, false;
    return;
  end if;

  foreach v_path in array coalesce(p_paths, '{}'::text[]) loop
    if v_path not like 'quotes/' || p_quote_id::text || '/%' then
      raise exception 'invalid_photo_path' using errcode = 'P0001';
    end if;
    insert into quote_photos (quote_id, storage_path) values (p_quote_id, v_path);
  end loop;

  return query select p_quote_id, p_code, true;
end $$;

-- ---------------------------------------------------------------- corregir o completar una cotización
create or replace function admin_update_quote(
  p_quote_id    uuid,
  p_service_id  text,
  p_name        text,
  p_phone       text,
  p_email       text,
  p_plate       text,
  p_brand       text,
  p_model       text,
  p_year        int,
  p_description text,
  p_source      text,
  p_assigned_to uuid,
  p_note        text,
  p_amount      int
) returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_old_customer uuid;
  v_old_phone    text;
  v_old_source   text;
  v_customer     uuid;
  v_vehicle      uuid;
  v_plate        text := nullif(p_plate, '');
  v_brand        text := nullif(p_brand, '');
  v_model        text := nullif(p_model, '');
begin
  if not is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select q.customer_id, q.source into v_old_customer, v_old_source from quotes q where q.id = p_quote_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_source = 'web' and v_old_source <> 'web' then
    raise exception 'invalid_source' using errcode = 'P0001';
  end if;

  select c.phone into v_old_phone from customers c where c.id = v_old_customer;
  if v_old_phone = p_phone then
    -- Mismo teléfono: se corrige el nombre y el correo de ese cliente.
    update customers set name = p_name, email = nullif(p_email, '') where id = v_old_customer;
    v_customer := v_old_customer;
  else
    -- Otro teléfono: la cotización pasa al cliente de ese número (existente, sin sobrescribirlo, o nuevo).
    insert into customers (name, phone, email)
    values (p_name, p_phone, nullif(p_email, ''))
    on conflict (phone) do update set email = coalesce(customers.email, excluded.email)
    returning id into v_customer;
  end if;

  if v_plate is not null and v_brand is not null and v_model is not null then
    insert into vehicles (customer_id, plate, brand, model, year)
    values (v_customer, v_plate, v_brand, v_model, p_year)
    on conflict (plate) do update
      set customer_id = coalesce(vehicles.customer_id, excluded.customer_id),
          year = coalesce(vehicles.year, excluded.year)
    returning id into v_vehicle;
  end if;

  update quotes set
    service_id = p_service_id,
    customer_id = v_customer,
    vehicle_id = v_vehicle,
    vehicle_brand = v_brand,
    vehicle_model = v_model,
    vehicle_plate = v_plate,
    vehicle_year = p_year,
    description = coalesce(p_description, ''),
    source = case when v_old_source = 'web' then 'web' else p_source end,
    assigned_to = p_assigned_to,
    internal_note = nullif(p_note, ''),
    estimated_amount = p_amount
  where id = p_quote_id;
end $$;

revoke all on function admin_create_quote(uuid, text, text, text, text, text, text, text, text, int, text, text, uuid, text, int, text[]) from public, anon;
grant execute on function admin_create_quote(uuid, text, text, text, text, text, text, text, text, int, text, text, uuid, text, int, text[]) to authenticated;
revoke all on function admin_update_quote(uuid, text, text, text, text, text, text, text, int, text, text, uuid, text, int) from public, anon;
grant execute on function admin_update_quote(uuid, text, text, text, text, text, text, text, int, text, text, uuid, text, int) to authenticated;

-- ---------------------------------------------------------------- avisos push
create table if not exists push_subscriptions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references staff(user_id) on delete cascade,   -- quitar a la persona de staff borra sus dispositivos
  endpoint     text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh       text not null check (length(p256dh) between 1 and 200),
  auth         text not null check (length(auth) between 1 and 100),
  user_agent   text check (length(user_agent) <= 300),
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on push_subscriptions (user_id);

create table if not exists push_events (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null check (kind in ('quote','appointment')),
  entity_id       uuid not null,
  url             text not null check (url ~ '^/admin/[a-z/-]+/[0-9a-f-]{36}$'),
  status          text not null default 'pending' check (status in ('pending','done','failed','expired')),
  attempts        int  not null default 0,
  next_attempt_at timestamptz not null default now(),
  locked_until    timestamptz,
  created_at      timestamptz not null default now(),
  unique (kind, entity_id)                                  -- un solo evento por cotización o solicitud: sin avisos duplicados
);
create index if not exists push_events_due_idx on push_events (next_attempt_at) where status = 'pending';

create table if not exists push_deliveries (
  event_id        uuid not null references push_events(id) on delete cascade,
  subscription_id uuid not null references push_subscriptions(id) on delete cascade,
  status          text not null default 'pending' check (status in ('pending','sent','failed')),
  attempts        int  not null default 0,
  last_http       int,
  sent_at         timestamptz,
  primary key (event_id, subscription_id)
);

alter table push_subscriptions enable row level security;
alter table push_events        enable row level security;
alter table push_deliveries    enable row level security;

revoke all on push_subscriptions, push_events, push_deliveries from public, anon, authenticated;
grant all on push_subscriptions, push_events, push_deliveries to service_role;
-- La persona solo LEE sus propios dispositivos (sin claves de cifrado). Escribir pasa siempre por el servidor (service role).
grant select (id, user_id, endpoint, user_agent, created_at, last_seen_at) on push_subscriptions to authenticated;
drop policy if exists push_subscriptions_own on push_subscriptions;
create policy push_subscriptions_own on push_subscriptions for select to authenticated using (user_id = auth.uid() and is_staff());

-- Cada cotización o solicitud NUEVA crea su evento en la misma transacción. Si crear el evento fallara, el guardado NO se pierde.
create or replace function enqueue_push_event() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  begin
    insert into push_events (kind, entity_id, url) values (tg_argv[0], new.id, tg_argv[1] || new.id::text)
    on conflict (kind, entity_id) do nothing;
  exception when others then
    raise warning 'push_events: no se pudo crear el evento (%)', sqlerrm;
  end;
  return new;
end $$;
revoke all on function enqueue_push_event() from public, anon, authenticated;

drop trigger if exists quotes_push_event on quotes;
create trigger quotes_push_event after insert on quotes
  for each row execute function enqueue_push_event('quote', '/admin/cotizaciones/');
drop trigger if exists appointments_push_event on appointments;
create trigger appointments_push_event after insert on appointments
  for each row execute function enqueue_push_event('appointment', '/admin/solicitud/');

-- Revocar el PIN de una persona borra sus dispositivos (deja de recibir avisos aunque la fila de staff siga).
create or replace function drop_push_on_revoke() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.revoked_at is not null then
    delete from push_subscriptions where user_id = new.user_id;
  end if;
  return new;
end $$;
revoke all on function drop_push_on_revoke() from public, anon, authenticated;
drop trigger if exists staff_pins_drop_push on staff_pins;
create trigger staff_pins_drop_push after insert or update of revoked_at on staff_pins
  for each row execute function drop_push_on_revoke();

-- Reclama eventos vencidos (varios envíos simultáneos no se pisan: skip locked + arrendamiento).
create or replace function claim_push_events(p_limit int default 10, p_lease_seconds int default 90)
returns setof push_events
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update push_events set status = 'expired', locked_until = null
  where status = 'pending' and created_at < now() - interval '12 hours';
  return query
  with c as (
    select e.id from push_events e
    where e.status = 'pending' and e.next_attempt_at <= now() and (e.locked_until is null or e.locked_until < now())
    order by e.created_at
    limit p_limit
    for update skip locked
  )
  update push_events e
     set locked_until = now() + make_interval(secs => p_lease_seconds), attempts = e.attempts + 1
    from c where e.id = c.id
  returning e.*;
end $$;

-- Dispositivos que deben recibir el evento: personas con acceso vigente (en staff y con PIN activo) y dispositivos que ya
-- existían cuando nació el evento (no se avisa retroactivamente a un dispositivo recién activado).
create or replace function push_event_targets(p_event_id uuid)
returns table (subscription_id uuid, endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into push_deliveries (event_id, subscription_id)
  select e.id, s.id
  from push_events e
  join push_subscriptions s on s.created_at <= e.created_at
  join staff st on st.user_id = s.user_id
  join staff_pins p on p.user_id = s.user_id and p.revoked_at is null
  where e.id = p_event_id
  on conflict do nothing;

  return query
  select s.id, s.endpoint, s.p256dh, s.auth
  from push_deliveries d
  join push_subscriptions s on s.id = d.subscription_id
  join staff st on st.user_id = s.user_id
  join staff_pins p on p.user_id = s.user_id and p.revoked_at is null
  where d.event_id = p_event_id and d.status = 'pending';
end $$;

create or replace function push_record_delivery(p_event_id uuid, p_subscription_id uuid, p_ok boolean, p_http int)
returns void
language sql security definer set search_path = public, pg_temp as $$
  update push_deliveries
     set attempts = attempts + 1, last_http = p_http,
         status = case when p_ok then 'sent' else status end,
         sent_at = case when p_ok then now() else sent_at end
   where event_id = p_event_id and subscription_id = p_subscription_id;
$$;

-- Cierra una pasada: sin pendientes -> done; con pendientes y sin reintentos -> failed; si no, próximo intento con espera creciente.
create or replace function push_finish_event(p_event_id uuid, p_max_attempts int default 6)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_attempts int;
  v_pending  int;
  v_status   text;
begin
  select attempts into v_attempts from push_events where id = p_event_id;
  if not found then return 'missing'; end if;
  select count(*) into v_pending from push_deliveries d
    join push_subscriptions s on s.id = d.subscription_id
    join staff_pins p on p.user_id = s.user_id and p.revoked_at is null
   where d.event_id = p_event_id and d.status = 'pending';
  if v_pending = 0 then
    v_status := 'done';
    update push_events set status = 'done', locked_until = null where id = p_event_id;
  elsif v_attempts >= p_max_attempts then
    v_status := 'failed';
    update push_deliveries set status = 'failed' where event_id = p_event_id and status = 'pending';
    update push_events set status = 'failed', locked_until = null where id = p_event_id;
  else
    v_status := 'pending';
    update push_events
       set locked_until = null,
           next_attempt_at = now() + make_interval(secs => case v_attempts when 1 then 30 when 2 then 120 when 3 then 600 when 4 then 1800 else 7200 end)
     where id = p_event_id;
  end if;
  return v_status;
end $$;

revoke all on function claim_push_events(int, int), push_event_targets(uuid), push_record_delivery(uuid, uuid, boolean, int), push_finish_event(uuid, int) from public, anon, authenticated;
grant execute on function claim_push_events(int, int), push_event_targets(uuid), push_record_delivery(uuid, uuid, boolean, int), push_finish_event(uuid, int) to service_role;

commit;
