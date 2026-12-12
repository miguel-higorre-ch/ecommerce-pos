-- F1-09 acceptance tests for staff order actions.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into public.categories (name) values ('F109 Category');
insert into public.brands (name) values ('F109 Brand');
insert into public.units_of_measure (name, abbreviation, allows_fraction)
values ('F109 Unit', 'F109', false);
insert into public.products (sku, name, category_id, brand_id, unit_id, cost_price, sale_price, minimum_stock, is_active)
values ('F109-1', 'F109 Product', (select id from public.categories where name = 'F109 Category'),
  (select id from public.brands where name = 'F109 Brand'),
  (select id from public.units_of_measure where abbreviation = 'F109'), 1, 10, 0, true);
insert into public.inventory_movements (product_id, movement_type, quantity_delta, balance_before, balance_after)
select id, 'OPENING', 20, 0, 0 from public.products where sku = 'F109-1';

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('f1090000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'f109-cashier@example.com', 'x', now(),
  '{"provider":"email","providers":["email"]}', '{"full_name":"F109 cashier"}', now(), now()),
 ('f1090000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'f109-inactive@example.com', 'x', now(),
  '{"provider":"email","providers":["email"]}', '{"full_name":"F109 inactive"}', now(), now());
update public.profiles set role = 'CASHIER' where id = 'f1090000-0000-0000-0000-000000000001';
update public.profiles set role = 'CASHIER', is_active = false where id = 'f1090000-0000-0000-0000-000000000002';

insert into public.orders (id, customer_name, customer_phone, delivery_method, subtotal, total, payment_status)
values
 ('f1090000-0000-0000-0000-000000000011', 'Test', '70000001', 'pickup', 10, 10, 'proof_submitted'),
 ('f1090000-0000-0000-0000-000000000012', 'Test', '70000002', 'pickup', 10, 10, 'pending'),
 ('f1090000-0000-0000-0000-000000000013', 'Test', '70000003', 'pickup', 10, 10, 'pending'),
 ('f1090000-0000-0000-0000-000000000014', 'Test', '70000004', 'pickup', 10, 10, 'proof_submitted');
insert into public.order_items (order_id, product_id, sku_snapshot, name_snapshot, quantity, unit_price, line_total)
select o.id, p.id, p.sku, p.name, 1, 10, 10 from public.orders o cross join public.products p
where o.id in ('f1090000-0000-0000-0000-000000000011','f1090000-0000-0000-0000-000000000012','f1090000-0000-0000-0000-000000000013','f1090000-0000-0000-0000-000000000014')
and p.sku = 'F109-1';
insert into public.stock_reservations (order_id, product_id, quantity)
select oi.order_id, oi.product_id, oi.quantity from public.order_items oi;
insert into public.order_payments (order_id, provider, amount, status)
values ('f1090000-0000-0000-0000-000000000011', 'manual_transfer', 10, 'proof_submitted'),
       ('f1090000-0000-0000-0000-000000000012', 'pay_at_store', 10, 'pending'),
       ('f1090000-0000-0000-0000-000000000014', 'manual_transfer', 10, 'proof_submitted');

select is(has_function_privilege('anon', 'public.review_payment(uuid,boolean,text)', 'execute'), false, 'anon cannot review payments');
select is(has_function_privilege('anon', 'public.mark_paid_at_store(uuid)', 'execute'), false, 'anon cannot mark store payment');
select is(has_function_privilege('anon', 'public.update_fulfillment(uuid,text)', 'execute'), false, 'anon cannot update fulfillment');
select is(has_function_privilege('anon', 'public.cancel_order(uuid,text)', 'execute'), false, 'anon cannot cancel orders');

select throws_ok($$select public.cancel_order('f1090000-0000-0000-0000-000000000012', 'test')$$,
  '42501', null, 'unauthenticated caller cannot cancel');
select set_config('request.jwt.claims', '{"sub":"f1090000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is(public.current_user_role(), null::public.app_role, 'inactive profile has no active staff role');
select throws_ok($$select public.cancel_order('f1090000-0000-0000-0000-000000000012', 'test')$$,
  '42501', null, 'inactive non-staff user cannot cancel');
select set_config('request.jwt.claims', '{"sub":"f1090000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(public.review_payment('f1090000-0000-0000-0000-000000000011', false, 'Comprobante ilegible'), null::uuid, 'rejection returns no sale');
select is((select payment_status from public.orders where id = 'f1090000-0000-0000-0000-000000000011'), 'rejected', 'rejection returns order to retryable state');
select is((select reviewed_by from public.order_payments where order_id = 'f1090000-0000-0000-0000-000000000011'), auth.uid(), 'reviewer is recorded');
select ok((select reviewed_at is not null and reject_reason = 'Comprobante ilegible' from public.order_payments where order_id = 'f1090000-0000-0000-0000-000000000011'), 'review time and reason are recorded');
select throws_ok($$select public.review_payment('f1090000-0000-0000-0000-000000000011', true, null)$$,
  '22023', 'transicion_pago_invalida: solo se revisan comprobantes enviados', 'cannot approve a rejected payment without resubmission');
select throws_ok($$select public.update_fulfillment('f1090000-0000-0000-0000-000000000012', 'shipped')$$,
  '22023', 'transicion_entrega_invalida: new no puede cambiar a shipped', 'invalid fulfillment transition has a clear error');
select lives_ok($$select public.update_fulfillment('f1090000-0000-0000-0000-000000000012', 'preparing')$$, 'pay at store may enter preparing');
select lives_ok($$select public.cancel_order('f1090000-0000-0000-0000-000000000013', 'Cliente desistió')$$, 'staff can cancel an unpaid order');
select is((select count(*)::int from public.stock_reservations where order_id = 'f1090000-0000-0000-0000-000000000013' and released_at is null), 0, 'cancellation releases active reservations');
select is((select metadata->>'reason' from public.audit_logs where entity_id = 'f1090000-0000-0000-0000-000000000013' and action = 'ORDER_CANCELLED'), 'Cliente desistió', 'cancellation reason is audited');
select ok(public.review_payment('f1090000-0000-0000-0000-000000000014', true, null) is not null, 'approval converts the order to a sale');
select is(public.review_payment('f1090000-0000-0000-0000-000000000014', true, null),
  (select sale_id from public.orders where id = 'f1090000-0000-0000-0000-000000000014'), 'approval retry returns the same sale');
select is((select count(*)::int from public.sales where idempotency_key = 'order:f1090000-0000-0000-0000-000000000014'), 1, 'approval retry does not duplicate the sale');

select * from finish();
rollback;
