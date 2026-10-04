-- H&O: esquema núcleo V1 (reservas, cotizaciones, clientes, vehículos, bloqueos, historial).
-- ESTADO: revisado (auditoría 2026-10-04, ver docs/HANDOFF.md). Aún NO ejecutado en el proyecto "H&O Motors".
-- Ejecutar UNA sola vez, en un proyecto nuevo y vacío. Va dentro de una transacción: si algo falla, no queda nada a medias.
--
-- Modelo de seguridad:
--  * El rol anónimo (anon) NO tiene permisos ni políticas: el público no lee ni escribe tablas directamente.
--  * El público envía solicitudes a rutas del servidor de Next.js, que validan, aplican anti-spam y
--    escriben con la service role key (solo servidor, variable de Netlify). La service role se salta RLS.
--  * H&O Admin entra con Supabase Auth; solo usuarios presentes en `staff` pasan las políticas RLS.
--  * La tabla `staff` solo se llena a mano (SQL Editor / service role). Ninguna política permite escribirla.
--
-- Convenciones que el SERVIDOR debe respetar al escribir:
--  * customers.phone: solo dígitos con código de país (ej. 56912345678), igual que customerKey() en la app.
--  * vehicles.plate: MAYÚSCULAS sin espacios ni guiones (normalizePlate()).
--  * slot_date / slot_time: hora local de Chile (America/Santiago). created_at/updated_at: timestamptz (UTC).
--  * appointments.code / quotes.code: referencia corta y adivinable (HO-XXXX). NUNCA usarla como credencial
--    para ver datos; si hay colisión (unique) el servidor genera otra y reintenta.

begin;

-- ---------------------------------------------------------------- enums
create type appointment_status as enum ('pendiente','confirmada','en_servicio','completada','cancelada');
create type quote_status       as enum ('nueva','en_revision','respondida');
create type tracking_status    as enum ('recibido','en_revision','en_trabajo','listo_para_retirar');

-- ---------------------------------------------------------------- staff (Diego, Cristóbal)
create table staff (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  email        text not null unique,
  display_name text not null check (length(display_name) between 2 and 80),
  created_at   timestamptz not null default now()
);

create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.staff where user_id = auth.uid());
$$;
revoke all on function is_staff() from public, anon;
grant execute on function is_staff() to authenticated;

-- ---------------------------------------------------------------- clientes y vehículos
create table customers (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(name) between 2 and 120),
  phone      text not null check (phone ~ '^[0-9]{8,15}$'),      -- normalizado, solo dígitos
  email      text check (email is null or (length(email) <= 254 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$')),
  created_at timestamptz not null default now(),
  unique (phone)                                                  -- un cliente por teléfono (el servidor hace upsert)
);

create table vehicles (
  id          uuid primary key default gen_random_uuid(),
  customer_id uuid references customers(id) on delete set null,
  plate       text not null check (plate ~ '^[A-Z0-9]{5,6}$'),
  brand       text not null check (length(brand) between 2 and 60),
  model       text not null check (length(model) between 1 and 60),
  year        int check (year between 1950 and 2100),
  km          int check (km >= 0),
  created_at  timestamptz not null default now(),
  unique (plate)
);
create index vehicles_customer_idx on vehicles (customer_id);

-- ---------------------------------------------------------------- reglas de agenda y bloqueos
-- Reglas semanales (editables desde H&O Admin). Sin filas = agenda cerrada.
create table availability_rules (
  id           uuid primary key default gen_random_uuid(),
  weekday      int not null check (weekday between 1 and 7),   -- 1 lunes ... 7 domingo
  open_time    time not null,
  close_time   time not null,
  slot_minutes int not null default 60 check (slot_minutes between 15 and 480),
  -- V1: un vehículo por bloque. El índice único de `appointments` lo impone; subir esto exige antes
  -- reemplazar ese índice por una función de reserva transaccional.
  capacity     int not null default 1 check (capacity = 1),
  check (close_time > open_time)
);

create table settings (
  key   text primary key check (length(key) between 1 and 80),
  value jsonb not null            -- ej.: min_advance_hours, horizon_days
);

create table time_blocks (
  id         uuid primary key default gen_random_uuid(),
  slot_date  date not null,
  slot_time  time,                -- null = día completo
  reason     text check (length(reason) <= 200),
  created_by uuid references staff(user_id) on delete set null,
  created_at timestamptz not null default now()
);
-- Evita duplicados (unique normal no sirve con NULL: permitiría varios "día completo" en la misma fecha).
create unique index time_blocks_slot_uniq on time_blocks (slot_date, slot_time) where slot_time is not null;
create unique index time_blocks_day_uniq  on time_blocks (slot_date) where slot_time is null;

-- ---------------------------------------------------------------- reservas (solicitudes de hora)
create table appointments (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^HO-[A-Z0-9]{4,8}$'),   -- referencia corta para el cliente
  status      appointment_status not null default 'pendiente',
  service_id  text not null check (length(service_id) between 1 and 60),  -- id de src/config/services.ts
  customer_id uuid not null references customers(id),
  vehicle_id  uuid not null references vehicles(id),
  slot_date   date not null,
  slot_time   time not null,
  comment     text check (length(comment) <= 500),
  internal_note text check (length(internal_note) <= 2000),
  work_done   text check (length(work_done) <= 2000),     -- al completar (la app lo captura en completeAppointment)
  km          int check (km >= 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
-- Capacidad 1 por bloque: dos solicitudes vigentes no pueden compartir hora (evita doble reserva
-- aunque dos clientes envíen al mismo tiempo; la segunda recibe violación unique 23505 = "slot_taken").
create unique index appointments_one_active_per_slot
  on appointments (slot_date, slot_time) where status <> 'cancelada';
create index appointments_date_idx     on appointments (slot_date, slot_time);
create index appointments_status_idx   on appointments (status);
create index appointments_customer_idx on appointments (customer_id);
create index appointments_vehicle_idx  on appointments (vehicle_id);

-- Una hora bloqueada (o día completo) no admite solicitudes vigentes, aunque el servidor falle en revisarlo.
create or replace function enforce_slot_not_blocked() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  -- Solo al crear, al mover de hora o al reactivar una cancelada (no al completar una cita ya existente).
  if tg_op = 'UPDATE' and new.slot_date = old.slot_date and new.slot_time = old.slot_time
     and old.status <> 'cancelada' then
    return new;
  end if;
  if new.status <> 'cancelada' and exists (
    select 1 from time_blocks b
    where b.slot_date = new.slot_date and (b.slot_time is null or b.slot_time = new.slot_time)
  ) then
    raise exception 'Hora bloqueada' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger appointments_not_blocked before insert or update of slot_date, slot_time, status on appointments
  for each row execute function enforce_slot_not_blocked();

-- ---------------------------------------------------------------- cotizaciones
create table quotes (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^HO-[A-Z0-9]{4,8}$'),
  status      quote_status not null default 'nueva',
  service_id  text not null check (length(service_id) between 1 and 60),
  customer_id uuid not null references customers(id),
  vehicle_id  uuid references vehicles(id),
  -- La cotización guarda marca/modelo/patente tal como los escribió la persona (la patente es opcional
  -- en /cotizar, y sin ella no se crea fila en `vehicles`).
  vehicle_brand text not null check (length(vehicle_brand) between 2 and 60),
  vehicle_model text not null check (length(vehicle_model) between 1 and 60),
  vehicle_plate text check (vehicle_plate is null or vehicle_plate ~ '^[A-Z0-9]{5,6}$'),
  description text not null check (length(description) between 5 and 1500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index quotes_status_idx   on quotes (status);
create index quotes_customer_idx on quotes (customer_id);

create table quote_photos (
  id           uuid primary key default gen_random_uuid(),
  quote_id     uuid not null references quotes(id) on delete cascade,
  -- Ruta dentro del bucket privado "quote-photos": quotes/<quote_id>/<archivo>.jpg (sin "..", sin "/" inicial).
  storage_path text not null check (length(storage_path) between 5 and 300
                                    and storage_path !~ '\.\.' and storage_path !~ '^/'),
  created_at   timestamptz not null default now(),
  unique (storage_path)
);
create index quote_photos_quote_idx on quote_photos (quote_id);

-- Máximo 4 fotos por cotización. Se bloquea la fila de la cotización para que dos inserciones
-- simultáneas no puedan pasar ambas el conteo.
create or replace function enforce_max_quote_photos() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  perform 1 from quotes where id = new.quote_id for update;
  if (select count(*) from quote_photos where quote_id = new.quote_id) >= 4 then
    raise exception 'Máximo 4 fotos por cotización' using errcode = 'P0001';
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
  work_done      text not null check (length(work_done) between 1 and 2000),
  notes          text check (length(notes) <= 2000),
  next_service_date date,                        -- recordatorio por fecha y/o
  next_service_km   int check (next_service_km >= 0),   -- por kilometraje
  created_at     timestamptz not null default now()
);
create index vehicle_history_vehicle_idx on vehicle_service_history (vehicle_id, performed_on desc);
create index vehicle_history_appt_idx    on vehicle_service_history (appointment_id);

-- ---------------------------------------------------------------- seguimiento por enlace privado (fase posterior)
-- El token en claro (aleatorio, >= 32 bytes) solo viaja en el enlace; aquí se guarda su SHA-256 en hex.
create table tracking_links (
  id             uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointments(id) on delete cascade,
  token_hash     text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  status         tracking_status not null default 'recibido',
  expires_at     timestamptz,
  created_at     timestamptz not null default now()
);
create index tracking_links_appt_idx on tracking_links (appointment_id);

-- updated_at automático
create or replace function touch_updated_at() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin new.updated_at = now(); return new; end $$;
create trigger appointments_touch before update on appointments for each row execute function touch_updated_at();
create trigger quotes_touch       before update on quotes       for each row execute function touch_updated_at();

-- ---------------------------------------------------------------- permisos y RLS
-- Defensa en profundidad: anon no tiene ningún permiso sobre las tablas (además de no tener políticas).
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables    from anon;
alter default privileges in schema public revoke all on sequences from anon;

do $$
declare t text;
begin
  foreach t in array array['staff','customers','vehicles','availability_rules','settings','time_blocks',
                           'appointments','quotes','quote_photos','vehicle_service_history','tracking_links']
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- Solo usuarios autenticados Y presentes en `staff`. `staff` es de solo lectura (su propia fila).
create policy staff_self            on staff                   for select to authenticated using (user_id = auth.uid());
create policy staff_all_customers   on customers               for all to authenticated using (is_staff()) with check (is_staff());
create policy staff_all_vehicles    on vehicles                for all to authenticated using (is_staff()) with check (is_staff());
create policy staff_all_rules       on availability_rules      for all to authenticated using (is_staff()) with check (is_staff());
create policy staff_all_settings    on settings                for all to authenticated using (is_staff()) with check (is_staff());
create policy staff_all_blocks      on time_blocks             for all to authenticated using (is_staff()) with check (is_staff());
create policy staff_all_appts       on appointments            for all to authenticated using (is_staff()) with check (is_staff());
create policy staff_all_quotes      on quotes                  for all to authenticated using (is_staff()) with check (is_staff());
create policy staff_all_qphotos     on quote_photos            for all to authenticated using (is_staff()) with check (is_staff());
create policy staff_all_history     on vehicle_service_history for all to authenticated using (is_staff()) with check (is_staff());
create policy staff_all_tracking    on tracking_links          for all to authenticated using (is_staff()) with check (is_staff());

-- Storage (bucket privado "quote-photos"): ver 0002_storage.sql.

commit;
