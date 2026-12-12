-- F1-10 acceptance tests. Run: npx supabase test db --local supabase/tests/expire_orders.test.sql
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into public.categories (name) values ('EXP Test Category');
insert into public.brands (name) values ('EXP Test Brand');
insert into public.units_of_measure (name, abbreviation, allows_fraction)
values ('EXP Test Unit', 'EXP', false);
insert into public.products (
  sku, name, category_id, brand_id, unit_id, cost_price, sale_price,
  minimum_stock, is_active, is_published
)
values (
  'EXP-1', 'EXP Product',
  (select id from public.categories where name = 'EXP Test Category'),
  (select id from public.brands where name = 'EXP Test Brand'),
  (select id from public.units_of_measure where abbreviation = 'EXP'),
  1, 10, 0, true, true
);
insert into public.inventory_movements (product_id, movement_type, quantity_delta, balance_before, balance_after)
select id, 'OPENING', 10, 0, 0 from public.products where sku = 'EXP-1';

insert into public.orders (
  id, customer_name, customer_phone, delivery_method, subtotal, total,
  payment_status, expires_at
)
values
  ('e1000000-0000-0000-0000-000000000001', 'Expired pending', '70000101', 'pickup', 10, 10, 'pending', now() - interval '1 minute'),
  ('e1000000-0000-0000-0000-000000000002', 'Expired rejected', '70000102', 'pickup', 10, 10, 'rejected', now() - interval '1 minute'),
  ('e1000000-0000-0000-0000-000000000003', 'Future pending', '70000103', 'pickup', 10, 10, 'pending', now() + interval '1 hour'),
  ('e1000000-0000-0000-0000-000000000004', 'Submitted proof', '70000104', 'pickup', 10, 10, 'proof_submitted', now() - interval '1 minute');

insert into public.order_payments (order_id, provider, amount, status)
values
  ('e1000000-0000-0000-0000-000000000001', 'manual_transfer', 10, 'pending'),
  ('e1000000-0000-0000-0000-000000000002', 'manual_transfer', 10, 'rejected'),
  ('e1000000-0000-0000-0000-000000000003', 'manual_transfer', 10, 'pending'),
  ('e1000000-0000-0000-0000-000000000004', 'manual_transfer', 10, 'proof_submitted');

insert into public.stock_reservations (order_id, product_id, quantity)
select o.id, p.id, 1
from public.orders o
cross join public.products p
where p.sku = 'EXP-1';

select is(has_function_privilege('anon', 'public.expire_orders()', 'execute'), false, 'anon cannot run expiration');
select is(has_function_privilege('authenticated', 'public.expire_orders()', 'execute'), false, 'authenticated cannot run expiration');
select is((select count(*)::integer from cron.job where jobname = 'storefront-expire-orders' and schedule = '*/5 * * * *'), 1, 'five-minute cron job is registered once');
select is(public.expire_orders(), 2, 'expires pending and rejected orders only');
select is((select payment_status from public.orders where id = 'e1000000-0000-0000-0000-000000000001'), 'expired', 'expired pending order is marked expired');
select is((select payment_status from public.orders where id = 'e1000000-0000-0000-0000-000000000002'), 'expired', 'expired rejected order is marked expired');
select is((select status from public.order_payments where order_id = 'e1000000-0000-0000-0000-000000000001'), 'expired', 'payment status mirrors expiration');
select is((select count(*)::integer from public.stock_reservations where order_id in ('e1000000-0000-0000-0000-000000000001','e1000000-0000-0000-0000-000000000002') and released_at is null), 0, 'expired reservations are released');
select is((select count(*)::integer from public.stock_reservations where order_id in ('e1000000-0000-0000-0000-000000000003','e1000000-0000-0000-0000-000000000004') and released_at is null), 2, 'future and proof-submitted reservations stay active');
select is((select available_qty from public.storefront_products where sku = 'EXP-1'), 8::numeric, 'available stock recovers after releasing expired reservations');
select is(public.expire_orders(), 0, 'second execution is idempotent');
select is((select payment_status from public.orders where id = 'e1000000-0000-0000-0000-000000000004'), 'proof_submitted', 'proof_submitted order never expires automatically');

select * from finish();
rollback;
