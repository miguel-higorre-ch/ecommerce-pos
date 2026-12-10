-- Inventory is read-only for clients. Cost columns stay inaccessible to
-- non-financial roles because reads use column-level grants.
alter table public.inventory_balances enable row level security;
alter table public.inventory_movements enable row level security;

revoke all on public.inventory_balances from anon, authenticated;
revoke all on public.inventory_movements from anon, authenticated;

grant select (product_id, quantity_on_hand, updated_at)
  on public.inventory_balances to authenticated;
grant select on public.inventory_movements to authenticated;

drop policy if exists inventory_balances_select on public.inventory_balances;
create policy inventory_balances_select
  on public.inventory_balances
  for select
  to authenticated
  using (public.current_user_role() is not null);

drop policy if exists inventory_movements_select on public.inventory_movements;
create policy inventory_movements_select
  on public.inventory_movements
  for select
  to authenticated
  using (public.current_user_role() is not null);
