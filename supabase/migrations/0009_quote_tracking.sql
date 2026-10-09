-- H&O Admin: seguimiento de cotizaciones (quién respondió y quién confirmó, con fecha).
-- Ejecutar DESPUÉS de 0001 a 0008. Idempotente. ADITIVA: no modifica ni borra registros; compatible con el código anterior
-- (se puede ejecutar ANTES de publicar).
--
-- * Estado nuevo `confirmada` (flujo: nueva -> en_revision -> respondida -> confirmada). Confirmar NO es responder:
--   se guardan por separado quién respondió (responded_*) y quién confirmó (confirmed_*).
-- * Las cotizaciones existentes quedan con esos campos en NULL (no se inventa quién respondió). Una "respondida" antigua sigue
--   siendo "respondida", solo que sin persona ni fecha.
-- * La persona sale de la SESIÓN (auth.uid() -> staff.display_name): nunca se elige a mano. Se guarda el id y el nombre completo
--   vigente en ese momento (si luego cambia el nombre en staff, el registro histórico no se reescribe).
-- * admin_quote_step() es la ÚNICA vía para cambiar estado/respuesta/confirmación: SECURITY INVOKER (RLS + is_staff()), bloquea la
--   fila (FOR UPDATE) y valida el estado actual, así dos acciones simultáneas no se pisan: la segunda recibe 'already' o 'conflict'
--   y no sobrescribe a la primera. Un trigger impide cambiar esos campos con un UPDATE directo.
--
-- Si el editor de Supabase se queja del primer ALTER TYPE, ejecútalo solo (sin el resto) y luego ejecuta el resto del archivo.
--
-- REVERSA (no borra datos de cotizaciones, pero pierde quién respondió/confirmó):
--   drop trigger if exists quotes_guard_steps on quotes; drop function if exists guard_quote_steps(), admin_quote_step(uuid, text, text);
--   update quotes set status = 'respondida' where status = 'confirmada';
--   alter table quotes drop column if exists responded_by, drop column if exists responded_by_name, drop column if exists responded_at,
--     drop column if exists confirmed_by, drop column if exists confirmed_by_name, drop column if exists confirmed_at;
--   (el valor 'confirmada' del enum puede quedarse; Postgres no permite quitarlo)

alter type quote_status add value if not exists 'confirmada';

begin;

alter table quotes add column if not exists responded_by      uuid references staff(user_id) on delete set null;
alter table quotes add column if not exists responded_by_name text;
alter table quotes add column if not exists responded_at      timestamptz;
alter table quotes add column if not exists confirmed_by      uuid references staff(user_id) on delete set null;
alter table quotes add column if not exists confirmed_by_name text;
alter table quotes add column if not exists confirmed_at      timestamptz;
alter table quotes drop constraint if exists quotes_responded_name_check;
alter table quotes add constraint quotes_responded_name_check check (responded_by_name is null or length(responded_by_name) between 1 and 80);
alter table quotes drop constraint if exists quotes_confirmed_name_check;
alter table quotes add constraint quotes_confirmed_name_check check (confirmed_by_name is null or length(confirmed_by_name) between 1 and 80);
create index if not exists quotes_responded_by_idx on quotes (responded_by);

-- Solo admin_quote_step puede tocar estado, respuesta y confirmación (marca la transacción con ho.quote_step).
create or replace function guard_quote_steps() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if (new.status is distinct from old.status
      or new.responded_by is distinct from old.responded_by or new.responded_by_name is distinct from old.responded_by_name
      or new.responded_at is distinct from old.responded_at
      or new.confirmed_by is distinct from old.confirmed_by or new.confirmed_by_name is distinct from old.confirmed_by_name
      or new.confirmed_at is distinct from old.confirmed_at)
     and coalesce(current_setting('ho.quote_step', true), '') <> '1'
     and current_user not in ('service_role', 'postgres', 'supabase_admin') then
    raise exception 'quote_step_required' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists quotes_guard_steps on quotes;
create trigger quotes_guard_steps before update on quotes for each row execute function guard_quote_steps();

-- Acciones: review | unreview | respond | confirm | unconfirm | reopen (p_to: 'nueva' | 'en_revision', solo para reopen).
-- Devuelve jsonb: outcome ('ok' | 'already' | 'conflict'), status y los datos de respuesta/confirmación vigentes.
create or replace function admin_quote_step(p_quote_id uuid, p_action text, p_to text default 'en_revision')
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  q       quotes%rowtype;
  v_name  text;
  v_out   text := 'ok';
begin
  if not is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select s.display_name into v_name from staff s where s.user_id = auth.uid();
  select * into q from quotes where id = p_quote_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  perform set_config('ho.quote_step', '1', true);

  if p_action = 'review' then
    if q.status = 'nueva' then update quotes set status = 'en_revision' where id = p_quote_id;
    elsif q.status = 'en_revision' then v_out := 'already'; else v_out := 'conflict'; end if;
  elsif p_action = 'unreview' then
    if q.status = 'en_revision' then update quotes set status = 'nueva' where id = p_quote_id;
    elsif q.status = 'nueva' then v_out := 'already'; else v_out := 'conflict'; end if;
  elsif p_action = 'respond' then
    if q.status in ('nueva', 'en_revision') then
      update quotes set status = 'respondida', responded_by = auth.uid(), responded_by_name = v_name, responded_at = now() where id = p_quote_id;
    elsif q.status in ('respondida', 'confirmada') then v_out := 'already'; else v_out := 'conflict'; end if;
  elsif p_action = 'confirm' then
    if q.status = 'respondida' then
      update quotes set status = 'confirmada', confirmed_by = auth.uid(), confirmed_by_name = v_name, confirmed_at = now() where id = p_quote_id;
    elsif q.status = 'confirmada' then v_out := 'already'; else v_out := 'conflict'; end if;
  elsif p_action = 'unconfirm' then
    if q.status = 'confirmada' then
      update quotes set status = 'respondida', confirmed_by = null, confirmed_by_name = null, confirmed_at = null where id = p_quote_id;
    elsif q.status = 'respondida' then v_out := 'already'; else v_out := 'conflict'; end if;
  elsif p_action = 'reopen' then
    if p_to not in ('nueva', 'en_revision') then
      raise exception 'invalid_action' using errcode = 'P0001';
    end if;
    if q.status in ('respondida', 'confirmada') then
      update quotes set status = p_to::quote_status, responded_by = null, responded_by_name = null, responded_at = null,
                        confirmed_by = null, confirmed_by_name = null, confirmed_at = null where id = p_quote_id;
    elsif q.status::text = p_to then v_out := 'already'; else v_out := 'conflict'; end if;
  else
    raise exception 'invalid_action' using errcode = 'P0001';
  end if;

  select * into q from quotes where id = p_quote_id;
  return jsonb_build_object(
    'outcome', v_out, 'status', q.status,
    'responded_by_name', q.responded_by_name, 'responded_at', q.responded_at,
    'confirmed_by_name', q.confirmed_by_name, 'confirmed_at', q.confirmed_at);
end $$;

revoke all on function admin_quote_step(uuid, text, text) from public, anon;
grant execute on function admin_quote_step(uuid, text, text) to authenticated;

commit;
