-- Stock counts are readable by ADMIN/MANAGER/INVENTORY_CLERK and written only
-- through the functions in the previous migration.
alter table public.stock_counts enable row level security;
alter table public.stock_count_items enable row level security;

revoke all on public.stock_counts from anon, authenticated;
revoke all on public.stock_count_items from anon, authenticated;

grant select on public.stock_counts to authenticated;
grant select on public.stock_count_items to authenticated;

drop policy if exists stock_counts_select on public.stock_counts;
create policy stock_counts_select
  on public.stock_counts
  for select
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK'));

drop policy if exists stock_count_items_select on public.stock_count_items;
create policy stock_count_items_select
  on public.stock_count_items
  for select
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK'));
