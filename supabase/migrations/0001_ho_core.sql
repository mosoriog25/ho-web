-- H&O: esquema núcleo V1 (reservas, cotizaciones, clientes, vehículos, bloqueos, historial).
-- ESTADO: diseñado, NO ejecutado ni verificado contra un proyecto Supabase real.
-- Revisar y probar en un proyecto nuevo antes de usar en producción.
--
-- Modelo de seguridad:
--  * Ninguna tabla tiene políticas para el rol anónimo: el público NO lee ni escribe tablas directamente.
--  * El público envía solicitudes a rutas del servidor de Next.js, que validan, aplican anti-spam y
--    escriben con la service role key (solo en el servidor, variable de Netlify).
--  * H&O Admin entra con Supabase Auth; solo usuarios en `staff` pasan las políticas RLS.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- enums
create type appointment_status as enum ('pendiente','confirmada','en_servicio','completada','cancelada');
create type quote_status       as enum ('nueva','en_revision','respondida');
create type tracking_status    as enum ('recibido','en_revision','en_trabajo','listo_para_retirar');

-- ---------------------------------------------------------------- staff (Diego, Cristóbal)
create table staff (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  email        text not null unique,
  display_name text not null,
  created_at   timestamptz not null default now()
);

create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------- clientes y vehículos
create table customers (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(name) between 2 and 120),
  phone      text not null check (length(phone) between 8 and 20),
  email      text,
  created_at timestamptz not null default now()
);
create index customers_phone_idx on customers (phone);

create table vehicles (
  id          uuid primary key default gen_random_uuid(),
  customer_id uuid references customers(id) on delete set null,
  plate       text not null check (plate ~ '^[A-Z0-9]{5,6}$'),
  brand       text not null,
  model       text not null,
  year        int check (year between 1950 and 2100),
  km          int check (km >= 0),
  created_at  timestamptz not null default now(),
  unique (plate)
);

-- ---------------------------------------------------------------- reglas de agenda y bloqueos
-- Reglas semanales (editables desde H&O Admin). Sin filas = agenda cerrada.
create table availability_rules (
  id           uuid primary key default gen_random_uuid(),
  weekday      int not null check (weekday between 1 and 7),   -- 1 lunes ... 7 domingo
  open_time    time not null,
  close_time   time not null,
  slot_minutes int not null default 60 check (slot_minutes between 15 and 480),
  capacity     int not null default 1 check (capacity >= 1),
  check (close_time > open_time)
);

create table settings (
  key   text primary key,
  value jsonb not null            -- ej.: min_advance_hours, horizon_days
);

create table time_blocks (
  id         uuid primary key default gen_random_uuid(),
  slot_date  date not null,
  slot_time  time,                -- null = día completo
  reason     text,
  created_by uuid references staff(user_id),
  created_at timestamptz not null default now(),
  unique (slot_date, slot_time)
);

-- ---------------------------------------------------------------- reservas (solicitudes de hora)
create table appointments (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,              -- referencia corta para el cliente (HO-XXXX)
  status      appointment_status not null default 'pendiente',
  service_id  text not null,                     -- id de src/config/services.ts
  customer_id uuid not null references customers(id),
  vehicle_id  uuid not null references vehicles(id),
  slot_date   date not null,
  slot_time   time not null,
  comment     text check (length(comment) <= 500),
  internal_note text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
-- Capacidad 1 por bloque: dos solicitudes vigentes no pueden compartir hora (evita doble reserva
-- aunque dos clientes envíen al mismo tiempo). Si H&O sube la capacidad, reemplazar por una
-- función de reserva que cuente filas dentro de una transacción.
create unique index appointments_one_active_per_slot
  on appointments (slot_date, slot_time) where status <> 'cancelada';
create index appointments_date_idx on appointments (slot_date, slot_time);
create index appointments_status_idx on appointments (status);

-- ---------------------------------------------------------------- cotizaciones
create table quotes (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  status      quote_status not null default 'nueva',
  service_id  text not null,
  customer_id uuid not null references customers(id),
  vehicle_id  uuid references vehicles(id),
  description text not null check (length(description) between 5 and 1500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table quote_photos (
  id           uuid primary key default gen_random_uuid(),
  quote_id     uuid not null references quotes(id) on delete cascade,
  storage_path text not null,                    -- bucket privado "quote-photos"
  created_at   timestamptz not null default now()
);
-- Máximo 4 fotos por cotización (también se valida en el servidor).
create or replace function enforce_max_quote_photos() returns trigger language plpgsql as $$
begin
  if (select count(*) from quote_photos where quote_id = new.quote_id) >= 4 then
    raise exception 'Máximo 4 fotos por cotización';
  end if;
  return new;
end $$;
create trigger quote_photos_max4 before insert on quote_photos
  for each row execute function enforce_max_quote_photos();

-- ---------------------------------------------------------------- historial del vehículo (ficha digital)
create table vehicle_service_history (
  id             uuid primary key default gen_random_uuid(),
  vehicle_id     uuid not null references vehicles(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,
  performed_on   date not null,
  km             int check (km >= 0),
  work_done      text not null,
  notes          text,
  next_service_date date,                        -- recordatorio por fecha y/o
  next_service_km   int check (next_service_km >= 0),   -- por kilometraje
  created_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------- seguimiento por enlace privado (fase posterior)
create table tracking_links (
  id             uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointments(id) on delete cascade,
  token_hash     text not null unique,           -- se guarda el hash; el token en claro solo va en el enlace
  status         tracking_status not null default 'recibido',
  expires_at     timestamptz,
  created_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------- RLS: solo personal autorizado
do $$
declare t text;
begin
  foreach t in array array['staff','customers','vehicles','availability_rules','settings','time_blocks',
                           'appointments','quotes','quote_photos','vehicle_service_history','tracking_links']
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

create policy staff_self   on staff for select using (user_id = auth.uid());
create policy staff_all_customers   on customers   for all using (is_staff()) with check (is_staff());
create policy staff_all_vehicles    on vehicles    for all using (is_staff()) with check (is_staff());
create policy staff_all_rules       on availability_rules for all using (is_staff()) with check (is_staff());
create policy staff_all_settings    on settings    for all using (is_staff()) with check (is_staff());
create policy staff_all_blocks      on time_blocks for all using (is_staff()) with check (is_staff());
create policy staff_all_appts       on appointments for all using (is_staff()) with check (is_staff());
create policy staff_all_quotes      on quotes      for all using (is_staff()) with check (is_staff());
create policy staff_all_qphotos     on quote_photos for all using (is_staff()) with check (is_staff());
create policy staff_all_history     on vehicle_service_history for all using (is_staff()) with check (is_staff());
create policy staff_all_tracking    on tracking_links for all using (is_staff()) with check (is_staff());

-- ---------------------------------------------------------------- Storage (fotos de cotización)
-- Crear en el panel de Supabase: bucket "quote-photos", PRIVADO. El servidor entrega URLs firmadas
-- de subida al cliente (expiran en minutos) y el Admin las lee con URLs firmadas de lectura.
-- Política de lectura para personal autorizado:
-- create policy "staff read quote photos" on storage.objects for select
--   using (bucket_id = 'quote-photos' and public.is_staff());

-- updated_at automático
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger appointments_touch before update on appointments for each row execute function touch_updated_at();
create trigger quotes_touch       before update on quotes       for each row execute function touch_updated_at();
