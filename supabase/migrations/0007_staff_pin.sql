-- H&O Admin: acceso con PIN personal de 8 dígitos (un PIN por persona del personal).
-- ESTADO: escrita, NO ejecutada en Supabase. La ejecuta el Founder a mano en el SQL Editor, después de 0001 a 0006.
-- Idempotente (if not exists / create or replace). No toca datos existentes.
--
-- * staff_pins guarda SOLO el hash del PIN (scrypt con sal propia, calculado en el servidor o por scripts/ops/staff-pin.mts).
--   Nunca hay PIN en texto plano. Una fila por persona: cambiar el PIN de una persona no afecta a las demás.
-- * revoked_at no nulo = PIN revocado (no entra). La fila de `staff` (identidad y permisos) no cambia.
-- * RLS activado y SIN políticas, y sin permisos para anon ni authenticated: ni el navegador ni una sesión de staff pueden
--   leerla. Solo la service role (servidor de Next.js y el script de operación).
-- * revoke_staff_sessions(user) borra las sesiones de Auth de esa persona (cierra sesión en todos sus equipos).
--
-- REVERSA:
--   drop function if exists revoke_staff_sessions(uuid);
--   drop table if exists staff_pins;

begin;

create table if not exists staff_pins (
  user_id    uuid primary key references staff(user_id) on delete cascade,
  pin_hash   text        not null check (pin_hash ~ '^scrypt\$[0-9]+\$[0-9]+\$[0-9]+\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$'),
  set_at     timestamptz not null default now(),
  revoked_at timestamptz
);

alter table staff_pins enable row level security;     -- sin políticas: nadie la lee ni escribe por la API pública
revoke all on staff_pins from public, anon, authenticated;
grant select, insert, update, delete on staff_pins to service_role;

create or replace function revoke_staff_sessions(p_user_id uuid)
returns int
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_deleted int;
begin
  -- Borrar la sesión invalida sus tokens de refresco (cascade) y getUser() deja de aceptar el token de acceso.
  delete from auth.sessions where user_id = p_user_id;
  get diagnostics v_deleted = row_count;
  return v_deleted;
end $$;

revoke all on function revoke_staff_sessions(uuid) from public, anon, authenticated;
grant execute on function revoke_staff_sessions(uuid) to service_role;

commit;
