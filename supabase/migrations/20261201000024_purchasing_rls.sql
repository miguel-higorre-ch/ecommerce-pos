-- Purchase orders, items, and goods receipts.
alter table public.suppliers enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_items enable row level security;
alter table public.goods_receipts enable row level security;
alter table public.goods_receipt_items enable row level security;

revoke all on public.suppliers from anon, authenticated;
revoke all on public.purchase_orders from anon, authenticated;
revoke all on public.purchase_order_items from anon, authenticated;
revoke all on public.goods_receipts from anon, authenticated;
revoke all on public.goods_receipt_items from anon, authenticated;

grant select on public.suppliers to authenticated;
grant select, insert, update, delete on public.suppliers to authenticated;

grant select on public.purchase_orders to authenticated;
grant select on public.purchase_order_items to authenticated;
grant select on public.goods_receipts to authenticated;
grant select on public.goods_receipt_items to authenticated;

drop policy if exists suppliers_select on public.suppliers;
create policy suppliers_select
  on public.suppliers
  for select
  to authenticated
  using (public.current_user_role() is not null);

drop policy if exists suppliers_insert on public.suppliers;
create policy suppliers_insert
  on public.suppliers
  for insert
  to authenticated
  with check (public.current_user_role() in ('ADMIN', 'MANAGER'));

drop policy if exists suppliers_update on public.suppliers;
create policy suppliers_update
  on public.suppliers
  for update
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER'))
  with check (public.current_user_role() in ('ADMIN', 'MANAGER'));

drop policy if exists suppliers_delete on public.suppliers;
create policy suppliers_delete
  on public.suppliers
  for delete
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER'));

drop policy if exists purchase_orders_select on public.purchase_orders;
create policy purchase_orders_select
  on public.purchase_orders
  for select
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK'));

drop policy if exists purchase_order_items_select on public.purchase_order_items;
create policy purchase_order_items_select
  on public.purchase_order_items
  for select
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK'));

drop policy if exists goods_receipts_select on public.goods_receipts;
create policy goods_receipts_select
  on public.goods_receipts
  for select
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK'));

drop policy if exists goods_receipt_items_select on public.goods_receipt_items;
create policy goods_receipt_items_select
  on public.goods_receipt_items
  for select
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK'));
