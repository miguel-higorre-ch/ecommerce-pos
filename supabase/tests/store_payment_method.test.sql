-- Verify collection tender is persisted and only cash creates a drawer movement.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into public.categories (name) values ('Store Tender Test Category');
insert into public.brands (name) values ('Store Tender Test Brand');
insert into public.units_of_measure (name, abbreviation, allows_fraction)
values ('Store Tender Test Unit', 'STTU', false);
insert into public.products (sku, name, category_id, brand_id, unit_id, cost_price, sale_price, minimum_stock, is_active)
values (
  'STORE-TENDER-1',
  'Store Tender Product',
  (select id from public.categories where name = 'Store Tender Test Category'),
  (select id from public.brands where name = 'Store Tender Test Brand'),
  (select id from public.units_of_measure where abbreviation = 'STTU'),
  1,
  10,
  0,
  true
);
insert into public.inventory_movements (product_id, movement_type, quantity_delta, balance_before, balance_after)
select id, 'OPENING', 10, 0, 0 from public.products where sku = 'STORE-TENDER-1';

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values (
  'ed160000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'store-tender-cashier@example.com', 'x', now(),
  '{"provider":"email","providers":["email"]}', '{"full_name":"Store Tender Cashier"}', now(), now()
);
update public.profiles set role = 'CASHIER' where id = 'ed160000-0000-4000-8000-000000000001';

insert into public.cash_registers (id, name)
values ('ed160000-0000-4000-8000-000000000002', 'Store Tender Register');
insert into public.cash_sessions (register_id, opened_by, opening_float, status)
values ('ed160000-0000-4000-8000-000000000002', 'ed160000-0000-4000-8000-000000000001', 100, 'OPEN');

insert into public.orders (id, customer_name, customer_phone, delivery_method, subtotal, total, payment_status)
values
  ('ed160000-0000-4000-8000-000000000011', 'Cash Customer', '70000011', 'pickup', 10, 10, 'pending'),
  ('ed160000-0000-4000-8000-000000000012', 'QR Customer', '70000012', 'pickup', 10, 10, 'pending'),
  ('ed160000-0000-4000-8000-000000000013', 'Card Customer', '70000013', 'pickup', 10, 10, 'pending');
insert into public.order_items (order_id, product_id, sku_snapshot, name_snapshot, quantity, unit_price, line_total)
select o.id, p.id, p.sku, p.name, 1, 10, 10
from public.orders o
cross join public.products p
where o.id in (
  'ed160000-0000-4000-8000-000000000011',
  'ed160000-0000-4000-8000-000000000012',
  'ed160000-0000-4000-8000-000000000013'
)
and p.sku = 'STORE-TENDER-1';
insert into public.stock_reservations (order_id, product_id, quantity)
select order_id, product_id, quantity
from public.order_items
where order_id in (
  'ed160000-0000-4000-8000-000000000011',
  'ed160000-0000-4000-8000-000000000012',
  'ed160000-0000-4000-8000-000000000013'
);
insert into public.order_payments (order_id, provider, amount, status)
values
  ('ed160000-0000-4000-8000-000000000011', 'pay_at_store', 10, 'pending'),
  ('ed160000-0000-4000-8000-000000000012', 'pay_at_store', 10, 'pending'),
  ('ed160000-0000-4000-8000-000000000013', 'pay_at_store', 10, 'pending');

select is(
  has_function_privilege('anon', 'public.mark_paid_at_store(uuid,public.payment_method)', 'execute'),
  false,
  'anon cannot mark store collection with a tender'
);
select set_config('request.jwt.claims', '{"sub":"ed160000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select ok(public.mark_paid_at_store('ed160000-0000-4000-8000-000000000011', 'CASH') is not null, 'cash collection creates a sale');
select is((select collection_method from public.order_payments where order_id = 'ed160000-0000-4000-8000-000000000011'), 'CASH'::public.payment_method, 'cash collection method is persisted');
select is((select method from public.sale_payments where sale_id = (select sale_id from public.orders where id = 'ed160000-0000-4000-8000-000000000011')), 'CASH'::public.payment_method, 'cash sale payment is recorded as cash');
select is((select count(*)::int from public.cash_movements where reference_id = (select sale_id from public.orders where id = 'ed160000-0000-4000-8000-000000000011')), 1, 'cash collection creates one drawer movement');

select ok(public.mark_paid_at_store('ed160000-0000-4000-8000-000000000012', 'QR') is not null, 'QR collection creates a sale');
select is((select collection_method from public.order_payments where order_id = 'ed160000-0000-4000-8000-000000000012'), 'QR'::public.payment_method, 'QR collection method is persisted');
select is((select method from public.sale_payments where sale_id = (select sale_id from public.orders where id = 'ed160000-0000-4000-8000-000000000012')), 'QR'::public.payment_method, 'QR sale payment is recorded as QR');
select is((select count(*)::int from public.cash_movements where reference_id = (select sale_id from public.orders where id = 'ed160000-0000-4000-8000-000000000012')), 0, 'QR collection does not create a drawer movement');

select ok(public.mark_paid_at_store('ed160000-0000-4000-8000-000000000013', 'CARD') is not null, 'card collection creates a sale');
select is((select collection_method from public.order_payments where order_id = 'ed160000-0000-4000-8000-000000000013'), 'CARD'::public.payment_method, 'card collection method is persisted');
select is((select method from public.sale_payments where sale_id = (select sale_id from public.orders where id = 'ed160000-0000-4000-8000-000000000013')), 'CARD'::public.payment_method, 'card sale payment is recorded as card');
select is((select count(*)::int from public.cash_movements where reference_id = (select sale_id from public.orders where id = 'ed160000-0000-4000-8000-000000000013')), 0, 'card collection does not create a drawer movement');

select is(
  public.mark_paid_at_store('ed160000-0000-4000-8000-000000000013', 'CASH'),
  (select sale_id from public.orders where id = 'ed160000-0000-4000-8000-000000000013'),
  'retry returns the existing sale'
);
select is((select collection_method from public.order_payments where order_id = 'ed160000-0000-4000-8000-000000000013'), 'CARD'::public.payment_method, 'retry does not change the recorded tender');
select throws_ok(
  $$select public.mark_paid_at_store('ed160000-0000-4000-8000-000000000013', 'TRANSFER')$$,
  '22023',
  'metodo_pago_invalido: en tienda se permite efectivo, QR o tarjeta',
  'transfer cannot be selected for collection at store'
);

select * from finish();
rollback;
