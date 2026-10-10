-- Versiones inmutables: cada PDF guarda cliente, vehículo y valores del momento.
begin;
create table if not exists public.quote_budgets (
 id uuid primary key,
 quote_id uuid not null references public.quotes(id) on delete cascade,
 service_name text not null check(length(service_name) between 1 and 80),
 items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items) between 1 and 30),
 total bigint not null check(total between 0 and 999999999),
 created_by uuid not null references public.staff(user_id),
 created_by_name text not null,
 customer_name text not null check(length(customer_name) between 1 and 120),
 vehicle text not null check(length(vehicle)<=240),
 quote_code text not null,
 created_at timestamptz not null default now()
);
create index if not exists quote_budgets_quote_idx on public.quote_budgets(quote_id,created_at desc);
alter table public.quote_budgets enable row level security;
revoke all on public.quote_budgets from public, anon, authenticated;
grant select,insert on public.quote_budgets to authenticated;
grant all on public.quote_budgets to service_role;
drop policy if exists staff_read_budgets on public.quote_budgets;
create policy staff_read_budgets on public.quote_budgets for select to authenticated using(public.is_staff());
drop policy if exists staff_create_budgets on public.quote_budgets;
create policy staff_create_budgets on public.quote_budgets for insert to authenticated with check(public.is_staff() and created_by=(select auth.uid()));
create or replace function public.validate_quote_budget() returns trigger
language plpgsql security invoker set search_path=public,pg_temp as $$
declare item jsonb; amount numeric:=0; who text;
begin
 if not public.is_staff() then raise exception 'forbidden' using errcode='42501'; end if;
 select display_name into who from public.staff where user_id=auth.uid();
 new.created_by:=auth.uid();new.created_by_name:=who;new.created_at:=now();
 for item in select value from jsonb_array_elements(new.items) loop
   if jsonb_typeof(item->'description')<>'string' or length(trim(item->>'description')) not between 1 and 160
      or not item ?& array['quantity','unitPrice','description']
      or jsonb_typeof(item->'quantity')<>'number' or jsonb_typeof(item->'unitPrice')<>'number'
      or (item->>'quantity')::numeric not between 1 and 999 or trunc((item->>'quantity')::numeric)<>(item->>'quantity')::numeric
      or (item->>'unitPrice')::numeric not between 0 and 999999999 or trunc((item->>'unitPrice')::numeric)<>(item->>'unitPrice')::numeric then
       raise exception 'invalid_budget' using errcode='P0001';
   end if;
   amount:=amount+(item->>'quantity')::numeric*(item->>'unitPrice')::numeric;
 end loop;
 new.total:=amount;
 return new;
end $$;
revoke all on function public.validate_quote_budget() from public,anon,authenticated;
drop trigger if exists validate_quote_budget on public.quote_budgets;
create trigger validate_quote_budget before insert on public.quote_budgets for each row execute function public.validate_quote_budget();
commit;
