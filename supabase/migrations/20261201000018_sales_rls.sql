-- Sales are written only by the post_sale function. Clients read sales they are
-- allowed to see: ADMIN/MANAGER see all, CASHIER sees own receipts.
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.sale_payments enable row level security;

revoke all on public.sales from anon, authenticated;
revoke all on public.sale_items from anon, authenticated;
revoke all on public.sale_payments from anon, authenticated;

grant select on public.sales to authenticated;
grant select on public.sale_items to authenticated;
grant select on public.sale_payments to authenticated;

drop policy if exists sales_select on public.sales;
create policy sales_select
  on public.sales
  for select
  to authenticated
  using (
    public.current_user_role() in ('ADMIN', 'MANAGER')
    or (public.current_user_role() = 'CASHIER' and cashier_id = auth.uid())
  );

drop policy if exists sale_items_select on public.sale_items;
create policy sale_items_select
  on public.sale_items
  for select
  to authenticated
  using (exists (select 1 from public.sales s where s.id = sale_id));

drop policy if exists sale_payments_select on public.sale_payments;
create policy sale_payments_select
  on public.sale_payments
  for select
  to authenticated
  using (exists (select 1 from public.sales s where s.id = sale_id));
