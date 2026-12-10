-- Row Level Security for the catalog.
alter table public.categories enable row level security;
alter table public.brands enable row level security;
alter table public.units_of_measure enable row level security;
alter table public.products enable row level security;
alter table public.product_price_history enable row level security;

revoke all on public.categories from anon;
revoke all on public.brands from anon;
revoke all on public.units_of_measure from anon;
revoke all on public.products from anon;
revoke all on public.product_price_history from anon;

grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.brands to authenticated;
grant select, insert, update, delete on public.units_of_measure to authenticated;
grant select, insert, update on public.products to authenticated;
grant select on public.product_price_history to authenticated;

-- Reference data: readable by any active staff member, writable by ADMIN/MANAGER.
do $$
declare
  t text;
begin
  foreach t in array array['categories', 'brands', 'units_of_measure'] loop
    execute format('drop policy if exists %I_select on public.%I', t, t);
    execute format(
      'create policy %I_select on public.%I for select to authenticated using (public.current_user_role() is not null)',
      t, t
    );

    execute format('drop policy if exists %I_write on public.%I', t, t);
    execute format(
      'create policy %I_write on public.%I for all to authenticated using (public.current_user_role() in (''ADMIN'', ''MANAGER'')) with check (public.current_user_role() in (''ADMIN'', ''MANAGER''))',
      t, t
    );
  end loop;
end
$$;

-- Products: readable by all active staff; written by ADMIN/MANAGER/INVENTORY_CLERK.
-- No delete policy: products are deactivated, never hard-deleted.
drop policy if exists products_select on public.products;
create policy products_select
  on public.products
  for select
  to authenticated
  using (public.current_user_role() is not null);

drop policy if exists products_insert on public.products;
create policy products_insert
  on public.products
  for insert
  to authenticated
  with check (public.current_user_role() in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK'));

drop policy if exists products_update on public.products;
create policy products_update
  on public.products
  for update
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK'))
  with check (public.current_user_role() in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK'));

-- Price history contains cost data: ADMIN/MANAGER only. Inserts come from a
-- security-definer trigger, so there is no client insert policy.
drop policy if exists product_price_history_select on public.product_price_history;
create policy product_price_history_select
  on public.product_price_history
  for select
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER'));
