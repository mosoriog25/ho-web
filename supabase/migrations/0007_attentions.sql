-- H&O Admin: Agenda de Atenciones (atenciones programadas a partir de una cotización).
-- ESTADO: escrita y probada en Postgres local (PGlite). NO ejecutada en Supabase: la ejecuta el Founder a mano en el SQL Editor.
-- Requiere 0001 (tablas quotes y staff, funciones is_staff y touch_updated_at). NO depende de 0006 ni de 0002 a 0005.
-- Solo AGREGA un tipo, una tabla y sus políticas; no toca ni borra datos existentes ni la web pública.
--
-- * Una atención = el día y la hora en que el cliente será atendido (NO la fecha de la cotización).
-- * start_at / end_at son instantes (timestamptz, UTC). El Admin los muestra en America/Santiago (maneja horario de verano).
-- * Una cotización puede tener VARIAS atenciones a lo largo del tiempo (p. ej. una cancelada y otra nueva), pero solo UNA vigente
--   (índice único parcial): evita duplicados accidentales aunque dos personas agenden a la vez.
-- * Horas simultáneas permitidas: no hay restricción de choque entre atenciones (la capacidad del taller aún no está definida).
-- * Historial protegido: la FK a quotes es ON DELETE RESTRICT. No se puede borrar una cotización que tenga atenciones (ni siquiera
--   canceladas) sin borrar antes, a propósito, sus atenciones. El Admin no ofrece borrar cotizaciones ni atenciones.
-- * Acceso: solo personal (is_staff()) vía RLS, y SOLO leer, crear y modificar: el personal no tiene permiso de DELETE ni TRUNCATE
--   sobre esta tabla (cancelar es un cambio de estado). anon no tiene ningún permiso. Borrar exige la service role (SQL Editor).
--
-- REVERSA (si hiciera falta):  drop table if exists attentions; drop type if exists attention_status;

begin;

do $$ begin
  create type attention_status as enum ('pendiente','confirmada','en_proceso','finalizada','cancelada');
exception when duplicate_object then null; end $$;

create table if not exists attentions (
  id          uuid primary key default gen_random_uuid(),
  quote_id    uuid not null references quotes(id) on delete restrict,
  start_at    timestamptz not null,
  end_at      timestamptz not null,
  status      attention_status not null default 'pendiente',
  notes       text check (notes is null or length(notes) <= 2000),
  assigned_to uuid references staff(user_id) on delete set null,
  created_by  uuid references staff(user_id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (end_at > start_at),
  check (end_at - start_at <= interval '24 hours')
);
create index if not exists attentions_start_idx  on attentions (start_at);
create index if not exists attentions_status_idx on attentions (status);
create index if not exists attentions_quote_idx  on attentions (quote_id);
-- Una sola atención vigente (no cancelada) por cotización.
create unique index if not exists attentions_one_active_per_quote on attentions (quote_id) where status <> 'cancelada';

drop trigger if exists attentions_touch on attentions;
create trigger attentions_touch before update on attentions for each row execute function touch_updated_at();

-- Permisos: anon nada; el personal (rol authenticated) solo lee, crea y modifica; nadie borra desde el cliente.
revoke all on attentions from anon;
revoke all on attentions from authenticated;
grant select, insert, update on attentions to authenticated;

alter table attentions enable row level security;
drop policy if exists staff_all_attentions    on attentions;
drop policy if exists staff_select_attentions on attentions;
drop policy if exists staff_insert_attentions on attentions;
drop policy if exists staff_update_attentions on attentions;
create policy staff_select_attentions on attentions for select to authenticated using (is_staff());
create policy staff_insert_attentions on attentions for insert to authenticated with check (is_staff());
create policy staff_update_attentions on attentions for update to authenticated using (is_staff()) with check (is_staff());

commit;

-- Pide a la API de Supabase que reconozca la tabla nueva sin esperar.
notify pgrst, 'reload schema';
