-- Application roles. Kept as a Postgres enum so RLS policies and functions can
-- reason about roles without free-text drift.
do $$
begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum ('ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_CLERK');
  end if;
end
$$;
