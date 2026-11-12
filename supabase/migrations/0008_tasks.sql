-- H&O Admin: Tareas internas, asignaciones, notificaciones y recordatorios (Fase 1). Fase 2 (push web) irá en 0009.
-- ESTADO: escrita y probada en Postgres local (PGlite). NO ejecutada en Supabase: la ejecuta el Founder a mano en el SQL Editor.
-- Requiere 0001 (staff, quotes, is_staff) y 0007 (attentions). Solo AGREGA tipos, tablas, funciones y políticas, y una columna
-- `staff.role`; no toca ni borra datos existentes ni la web pública.
--
-- ROLES: staff.role = 'owner' | 'worker'. Las personas que YA están en `staff` al ejecutar esta migración quedan como 'owner'
-- (Martín, Diego y Cristóbal); las que se agreguen después nacen 'worker'. Cambiar un rol se hace a mano (SQL Editor):
--   update staff set role = 'worker' where email = '...';
-- AUTORIZACIÓN (RLS):
--  * tasks: la ve un owner, quien la creó o quien está asignado. Crea cualquier staff (como creador). Modifica todo un owner o
--    el creador; un asignado SOLO puede cambiar el estado (lo impone un trigger). Nadie borra desde el cliente (cancelar = estado).
--  * task_assignees: la ve quien ve la tarea; asigna y desasigna un owner o el creador.
--  * notifications: cada persona ve y marca como leídas SOLO las suyas (permiso de UPDATE solo sobre read_at). Las crean
--    únicamente funciones del servidor / triggers; nadie las borra desde el cliente.
--  * Las funciones de apoyo son SECURITY DEFINER para evitar recursión entre las políticas de tasks y task_assignees.
-- RECORDATORIOS: generate_task_reminders() es idempotente (clave única (user_id, dedupe_key)) y solo la ejecuta service_role.
--
-- REVERSA (si hiciera falta):
--   drop function if exists generate_task_reminders(timestamptz), create_task(text, text, timestamptz, text, task_priority, int[], uuid, uuid, uuid[]), set_task_assignees(uuid, uuid[]);
--   drop table if exists notifications, task_assignees, tasks;
--   drop type if exists notification_kind, task_priority, task_status; alter table staff drop column if exists role;
--   drop function if exists is_owner(), can_see_task(uuid), can_manage_task(uuid), is_task_assignee(uuid), tasks_before_write(), notify_task_assignment();

begin;

-- ---------------------------------------------------------------- roles
alter table staff add column if not exists role text not null default 'owner';   -- los existentes quedan owner
alter table staff alter column role set default 'worker';                       -- los nuevos nacen worker
do $$ begin
  alter table staff add constraint staff_role_check check (role in ('owner','worker'));
exception when duplicate_object then null; end $$;

create or replace function is_owner() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.staff where user_id = auth.uid() and role = 'owner');
$$;

-- ---------------------------------------------------------------- tipos y tablas
do $$ begin create type task_status as enum ('pendiente','en_proceso','completada','cancelada'); exception when duplicate_object then null; end $$;
do $$ begin create type task_priority as enum ('baja','normal','alta','urgente'); exception when duplicate_object then null; end $$;
do $$ begin create type notification_kind as enum ('task_assigned','task_reminder'); exception when duplicate_object then null; end $$;

create table if not exists tasks (
  id             uuid primary key default gen_random_uuid(),
  title          text not null check (length(title) between 3 and 140),
  description    text check (description is null or length(description) <= 4000),
  due_at         timestamptz,                                  -- null = sin fecha (no genera recordatorios)
  address        text check (address is null or length(address) <= 300),
  priority       task_priority not null default 'normal',
  status         task_status not null default 'pendiente',
  -- minutos antes de due_at: 1440 = 24 h, 60 = 1 h, 0 = al momento. Vacío = sin recordatorios.
  reminder_offsets int[] not null default '{1440,60,0}' check (reminder_offsets <@ '{1440,60,0}'::int[]),
  reminders_from timestamptz not null default now(),           -- no se generan recordatorios cuyo momento sea anterior a esto
  quote_id       uuid references quotes(id) on delete restrict,
  attention_id   uuid references attentions(id) on delete restrict,
  created_by     uuid references staff(user_id) on delete set null,
  completed_at   timestamptz,
  completed_by   uuid references staff(user_id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists tasks_due_idx        on tasks (due_at) where due_at is not null;
create index if not exists tasks_status_idx     on tasks (status);
create index if not exists tasks_quote_idx      on tasks (quote_id);
create index if not exists tasks_attention_idx  on tasks (attention_id);
create index if not exists tasks_created_by_idx on tasks (created_by);

create table if not exists task_assignees (
  task_id     uuid not null references tasks(id) on delete cascade,
  user_id     uuid not null references staff(user_id) on delete cascade,
  assigned_by uuid references staff(user_id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key (task_id, user_id)
);
create index if not exists task_assignees_user_idx on task_assignees (user_id);

create table if not exists notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references staff(user_id) on delete cascade,
  kind       notification_kind not null,
  task_id    uuid references tasks(id) on delete cascade,
  title      text not null check (length(title) <= 200),
  body       text check (body is null or length(body) <= 400),
  dedupe_key text not null,                                    -- evita duplicados: un aviso por (persona, clave)
  created_at timestamptz not null default now(),
  read_at    timestamptz,
  unique (user_id, dedupe_key)
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx on notifications (user_id) where read_at is null;

-- ---------------------------------------------------------------- funciones de apoyo (sin recursión de RLS)
create or replace function is_task_assignee(p_task uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.task_assignees where task_id = p_task and user_id = auth.uid());
$$;
create or replace function can_manage_task(p_task uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.is_owner() or exists (select 1 from public.tasks where id = p_task and created_by = auth.uid());
$$;
create or replace function can_see_task(p_task uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.can_manage_task(p_task) or public.is_task_assignee(p_task);
$$;
revoke all on function is_owner(), is_task_assignee(uuid), can_manage_task(uuid), can_see_task(uuid) from public, anon;
grant execute on function is_owner(), is_task_assignee(uuid), can_manage_task(uuid), can_see_task(uuid) to authenticated;

-- ---------------------------------------------------------------- reglas de escritura de tasks (trigger)
create or replace function tasks_before_write() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    new.reminders_from := now();
    new.completed_at := case when new.status = 'completada' then now() end;
    new.completed_by := case when new.status = 'completada' then auth.uid() end;
    return new;
  end if;
  -- UPDATE. auth.uid() es null para la service role (mantenimiento): se permite todo.
  if auth.uid() is not null then
    if new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at then
      raise exception 'No se puede cambiar el creador' using errcode = 'P0001';
    end if;
    if not (public.is_owner() or old.created_by = auth.uid()) then
      -- un asignado que no es creador ni owner: solo puede cambiar el estado
      if (new.title, new.description, new.due_at, new.address, new.priority, new.reminder_offsets, new.reminders_from, new.quote_id, new.attention_id)
         is distinct from
         (old.title, old.description, old.due_at, old.address, old.priority, old.reminder_offsets, old.reminders_from, old.quote_id, old.attention_id) then
        raise exception 'Solo puedes cambiar el estado de esta tarea' using errcode = 'P0001';
      end if;
    end if;
  end if;
  if new.due_at is distinct from old.due_at or new.reminder_offsets is distinct from old.reminder_offsets then
    new.reminders_from := now();                                -- reprogramar reinicia los recordatorios
  end if;
  if new.status is distinct from old.status then                 -- el cierre lo fija el servidor, no el cliente
    new.completed_at := case when new.status = 'completada' then now() end;
    new.completed_by := case when new.status = 'completada' then auth.uid() end;
  else
    new.completed_at := old.completed_at;
    new.completed_by := old.completed_by;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists tasks_write on tasks;
create trigger tasks_write before insert or update on tasks for each row execute function tasks_before_write();

-- ---------------------------------------------------------------- aviso inmediato al asignar
create or replace function notify_task_assignment() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.notifications (user_id, kind, task_id, title, body, dedupe_key)
  select new.user_id, 'task_assigned', t.id, 'Nueva tarea: ' || t.title,
         case when t.due_at is not null then to_char(t.due_at at time zone 'America/Santiago', 'DD-MM-YYYY HH24:MI') end,
         'assigned:' || t.id || ':' || new.user_id || ':' || (extract(epoch from new.assigned_at) * 1000)::bigint
  from public.tasks t
  where t.id = new.task_id and new.user_id is distinct from auth.uid()   -- no se avisa a quien se asigna a sí mismo
  on conflict (user_id, dedupe_key) do nothing;
  return new;
end $$;
drop trigger if exists task_assignees_notify on task_assignees;
create trigger task_assignees_notify after insert on task_assignees for each row execute function notify_task_assignment();

-- ---------------------------------------------------------------- recordatorios idempotentes (solo service_role)
create or replace function generate_task_reminders(p_now timestamptz default now()) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare n int;
begin
  with due as (
    select t.id as task_id, a.user_id, o.off, t.title, t.due_at
    from public.tasks t
    join public.task_assignees a on a.task_id = t.id
    cross join lateral unnest(t.reminder_offsets) as o(off)
    where t.status in ('pendiente', 'en_proceso') and t.due_at is not null
      and t.due_at - make_interval(mins => o.off) <= p_now                                    -- ya llegó el momento
      and t.due_at - make_interval(mins => o.off) >= greatest(t.reminders_from, a.assigned_at) -- no avisos "del pasado"
      and p_now <= t.due_at + interval '2 hours'                                              -- ni de tareas vencidas hace rato
  ), ins as (
    insert into public.notifications (user_id, kind, task_id, title, body, dedupe_key)
    select user_id, 'task_reminder', task_id,
           case off when 0 then 'Ahora: ' when 60 then 'En 1 hora: ' else 'En 24 horas: ' end || title,
           to_char(due_at at time zone 'America/Santiago', 'DD-MM-YYYY HH24:MI'),
           'reminder:' || task_id || ':' || off || ':' || extract(epoch from due_at)::bigint
    from due
    on conflict (user_id, dedupe_key) do nothing
    returning 1
  )
  select count(*) into n from ins;
  return n;
end $$;
revoke all on function generate_task_reminders(timestamptz) from public, anon, authenticated;
grant execute on function generate_task_reminders(timestamptz) to service_role;

-- ---------------------------------------------------------------- crear / reasignar de forma atómica (respetan RLS: SECURITY INVOKER)
-- Una sola transacción: la tarea y sus responsables se crean juntos o no se crea nada.
create or replace function create_task(
  p_title text, p_description text, p_due_at timestamptz, p_address text, p_priority task_priority,
  p_reminder_offsets int[], p_quote_id uuid, p_attention_id uuid, p_assignees uuid[]
) returns uuid language plpgsql set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  insert into tasks (title, description, due_at, address, priority, reminder_offsets, quote_id, attention_id, created_by)
  values (p_title, p_description, p_due_at, p_address, p_priority, coalesce(p_reminder_offsets, '{}'), p_quote_id, p_attention_id, auth.uid())
  returning id into v_id;
  insert into task_assignees (task_id, user_id, assigned_by)
  select v_id, u, auth.uid() from (select distinct unnest(coalesce(p_assignees, '{}')) as u) x;
  return v_id;
end $$;

-- Deja exactamente `p_assignees` como responsables (quita los que sobran, agrega los nuevos; a los que ya estaban no se les reavisa).
create or replace function set_task_assignees(p_task uuid, p_assignees uuid[]) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  delete from task_assignees where task_id = p_task and not (user_id = any (coalesce(p_assignees, '{}')));
  insert into task_assignees (task_id, user_id, assigned_by)
  select p_task, u, auth.uid() from (select distinct unnest(coalesce(p_assignees, '{}')) as u) x
  on conflict (task_id, user_id) do nothing;
end $$;
revoke all on function create_task(text, text, timestamptz, text, task_priority, int[], uuid, uuid, uuid[]) from public, anon;
revoke all on function set_task_assignees(uuid, uuid[]) from public, anon;
grant execute on function create_task(text, text, timestamptz, text, task_priority, int[], uuid, uuid, uuid[]) to authenticated;
grant execute on function set_task_assignees(uuid, uuid[]) to authenticated;

-- ---------------------------------------------------------------- permisos y RLS
revoke all on tasks, task_assignees, notifications from anon;
revoke all on tasks, task_assignees, notifications from authenticated;
grant select, insert, update on tasks to authenticated;                 -- sin DELETE
grant select, insert, delete on task_assignees to authenticated;
grant select on notifications to authenticated;
grant update (read_at) on notifications to authenticated;               -- solo se puede marcar como leída

alter table tasks enable row level security;
alter table task_assignees enable row level security;
alter table notifications enable row level security;

drop policy if exists tasks_select on tasks;
drop policy if exists tasks_insert on tasks;
drop policy if exists tasks_update on tasks;
-- `created_by = auth.uid()` va en línea: un INSERT ... RETURNING evalúa esta política sobre la fila recién creada, que una función
-- STABLE (can_see_task) aún no ve en su instantánea.
create policy tasks_select on tasks for select to authenticated using (is_staff() and (created_by = auth.uid() or can_see_task(id)));
create policy tasks_insert on tasks for insert to authenticated with check (is_staff() and created_by = auth.uid());
create policy tasks_update on tasks for update to authenticated using (is_staff() and (created_by = auth.uid() or can_see_task(id))) with check (is_staff() and (created_by = auth.uid() or can_see_task(id)));

drop policy if exists assignees_select on task_assignees;
drop policy if exists assignees_insert on task_assignees;
drop policy if exists assignees_delete on task_assignees;
create policy assignees_select on task_assignees for select to authenticated using (is_staff() and can_see_task(task_id));
create policy assignees_insert on task_assignees for insert to authenticated with check (is_staff() and can_manage_task(task_id) and assigned_by = auth.uid());
create policy assignees_delete on task_assignees for delete to authenticated using (is_staff() and can_manage_task(task_id));

drop policy if exists notifications_select on notifications;
drop policy if exists notifications_update on notifications;
create policy notifications_select on notifications for select to authenticated using (is_staff() and user_id = auth.uid());
create policy notifications_update on notifications for update to authenticated using (is_staff() and user_id = auth.uid()) with check (is_staff() and user_id = auth.uid());

commit;

notify pgrst, 'reload schema';
