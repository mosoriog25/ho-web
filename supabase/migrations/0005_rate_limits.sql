-- H&O G5.1: límite de frecuencia (rate limiting) de las rutas públicas /api.
-- Ejecutar DESPUÉS de 0001 a 0004. Idempotente (if not exists / create or replace).
--
-- Cómo funciona:
--  * El servidor de Next.js llama a rate_limit_hit(clave, límite, ventana_en_segundos) UNA vez por petición.
--  * La clave es "<ruta>:<ventana>:<HMAC de la IP>". La IP se hashea en el servidor con una sal secreta
--    (RATE_LIMIT_SALT) ANTES de llegar aquí: esta tabla NUNCA contiene una IP en claro.
--  * Ventana fija: el contador se reinicia al empezar cada ventana. El incremento es atómico
--    (INSERT ... ON CONFLICT DO UPDATE), así que muchas peticiones simultáneas se cuentan exactamente.
--  * Devuelve si la petición está permitida y, si no, cuántos segundos faltan (para la cabecera Retry-After).
--
-- Seguridad:
--  * La tabla tiene RLS activado y SIN políticas, y se le quitan los permisos a anon y authenticated.
--  * Solo la service role (servidor) puede ejecutar las funciones.
--
-- Limpieza: rate_limit_purge() borra ventanas viejas (la usará /api/cron/cleanup en G5.2);
-- además rate_limit_hit() purga de forma oportunista (2 % de las llamadas), para no depender solo del cron.

create table if not exists rate_limits (
  key          text        not null check (length(key) between 1 and 200),
  window_start timestamptz not null,
  hits         int         not null default 0,
  primary key (key, window_start)
);
create index if not exists rate_limits_window_idx on rate_limits (window_start);

alter table rate_limits enable row level security;   -- sin políticas: nadie la lee ni escribe por la API
revoke all on rate_limits from anon, authenticated;

create or replace function rate_limit_hit(p_key text, p_limit int, p_window_seconds int)
returns table (allowed boolean, hits int, retry_after int)
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_start timestamptz;
  v_end   timestamptz;
  v_hits  int;
begin
  if p_limit < 1 or p_window_seconds < 1 or p_window_seconds > 7 * 86400 then
    raise exception 'invalid_rate_limit_arguments' using errcode = 'P0001';
  end if;

  v_start := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_end   := v_start + make_interval(secs => p_window_seconds);

  insert into rate_limits as r (key, window_start, hits)
  values (p_key, v_start, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning r.hits into v_hits;

  -- Mantenimiento oportunista: ventanas de más de 2 días ya no sirven para nada.
  if random() < 0.02 then
    delete from rate_limits where window_start < now() - interval '2 days';
  end if;

  allowed := v_hits <= p_limit;
  hits := v_hits;
  retry_after := greatest(1, ceil(extract(epoch from (v_end - now())))::int);
  return next;
end $$;

create or replace function rate_limit_purge(p_older_than interval default interval '2 days')
returns int
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_deleted int;
begin
  delete from rate_limits where window_start < now() - p_older_than;
  get diagnostics v_deleted = row_count;
  return v_deleted;
end $$;

revoke all on function rate_limit_hit(text, int, int) from public, anon, authenticated;
revoke all on function rate_limit_purge(interval)     from public, anon, authenticated;
grant execute on function rate_limit_hit(text, int, int) to service_role;
grant execute on function rate_limit_purge(interval)     to service_role;
