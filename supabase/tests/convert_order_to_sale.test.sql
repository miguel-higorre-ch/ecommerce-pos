-- F1-08 acceptance tests: convert_order_to_sale
-- Run with: npx supabase test db --local supabase/tests/convert_order_to_sale.test.sql
begin;

create extension if not exists pgtap with schema extensions;

select plan(56);

-- ---------------------------------------------------------------------------
-- Fixtures (all rolled back at the end)
-- ---------------------------------------------------------------------------
insert into public.categories (name) values ('CVT Test Category');
insert into public.brands (name) values ('CVT Test Brand');
insert into public.units_of_measure (name, abbreviation, allows_fraction)
values ('CVT Test Pieza', 'CVT_PZA', false);

insert into public.products (
  sku, name, category_id, brand_id, unit_id,
  cost_price, sale_price, minimum_stock, is_active, is_published
)
values
  ('CVT-P1', 'CVT Producto 1', (select id from public.categories where name = 'CVT Test Category'),
   (select id from public.brands where name = 'CVT Test Brand'),
   (select id from public.units_of_measure where abbreviation = 'CVT_PZA'), 50.00, 100.00, 2, true, true),
  ('CVT-P2', 'CVT Producto 2', (select id from public.categories where name = 'CVT Test Category'),
   (select id from public.brands where name = 'CVT Test Brand'),
   (select id from public.units_of_measure where abbreviation = 'CVT_PZA'), 20.00, 30.00, 2, true, true),
  ('CVT-P3', 'CVT Producto 3', (select id from public.categories where name = 'CVT Test Category'),
   (select id from public.brands where name = 'CVT Test Brand'),
   (select id from public.units_of_measure where abbreviation = 'CVT_PZA'), 5.00, 10.00, 2, true, true),
  ('CVT-P4', 'CVT Producto 4', (select id from public.categories where name = 'CVT Test Category'),
   (select id from public.brands where name = 'CVT Test Brand'),
   (select id from public.units_of_measure where abbreviation = 'CVT_PZA'), 30.00, 40.00, 2, true, true),
  ('CVT-P5', 'CVT Producto 5', (select id from public.categories where name = 'CVT Test Category'),
   (select id from public.brands where name = 'CVT Test Brand'),
   (select id from public.units_of_measure where abbreviation = 'CVT_PZA'), 50.00, 100.00, 2, true, true);

insert into public.inventory_movements (product_id, movement_type, quantity_delta, balance_before, balance_after)
select p.id, 'OPENING',
       case p.sku when 'CVT-P2' then 5 when 'CVT-P3' then 50 else 10 end,
       0, 0
from public.products p
where p.sku in ('CVT-P1', 'CVT-P2', 'CVT-P3', 'CVT-P4', 'CVT-P5');

-- Staff users (the auth trigger creates their profiles as CASHIER).
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at
)
values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'cvt-admin@example.com', 'x', now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"CVT Admin"}'::jsonb, now(), now()),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'cvt-manager@example.com', 'x', now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"CVT Manager"}'::jsonb, now(), now()),
  ('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'cvt-cashier@example.com', 'x', now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"CVT Cashier"}'::jsonb, now(), now());

update public.profiles set role = 'ADMIN'
where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set role = 'MANAGER'
where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set role = 'CASHIER'
where id = '33333333-3333-3333-3333-333333333333';

-- One open cash session for the admin (used by pay_at_store and POS checks).
insert into public.cash_registers (name) values ('CVT Register');
insert into public.cash_sessions (register_id, opened_by, opening_float, status)
select id, '11111111-1111-1111-1111-111111111111', 100.00, 'OPEN'
from public.cash_registers
where name = 'CVT Register';

update public.storefront_settings
set value = '0.20'::jsonb
where key = 'admin_discount_limit';

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function _cvt_prod(p_sku text)
returns uuid
language sql
stable
as $$
  select id from public.products where sku = p_sku;
$$;

create or replace function _cvt_claim(p_user_id uuid)
returns void
language sql
as $$
  select set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', p_user_id, 'role', 'authenticated')::text,
    true
  );
$$;

create or replace function _cvt_create_order(
  p_key text,
  p_items jsonb,
  p_discount numeric default 0
)
returns uuid
language plpgsql
as $$
declare
  v_order_id uuid;
begin
  perform public.create_order(
    jsonb_build_object(
      'customer_name', 'CVT Cliente',
      'customer_phone', '70000999',
      'delivery_method', 'pickup',
      'discount_total', p_discount,
      'items', p_items
    ),
    p_key
  );

  select id into v_order_id
  from public.orders
  where idempotency_key = p_key;

  return v_order_id;
end;
$$;

create or replace function _cvt_mark_paid(
  p_order_id uuid,
  p_provider text default 'manual_qr',
  p_amount numeric default null
)
returns void
language plpgsql
as $$
declare
  v_total numeric(12, 2);
begin
  select total into v_total from public.orders where id = p_order_id;

  update public.orders
  set payment_status = 'paid'
  where id = p_order_id;

  insert into public.order_payments (order_id, provider, provider_ref, amount, status)
  values (
    p_order_id,
    p_provider,
    'CVT-' || p_order_id::text,
    coalesce(p_amount, v_total),
    'paid'
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Grants: conversion is internal, POS keeps its authenticated entry point.
-- ---------------------------------------------------------------------------
select is(
  has_function_privilege('anon', 'public.convert_order_to_sale(uuid)', 'execute'),
  false,
  'anon no puede ejecutar convert_order_to_sale'
);

select is(
  has_function_privilege('authenticated', 'public.convert_order_to_sale(uuid)', 'execute'),
  false,
  'authenticated no recibe execute directo sobre convert_order_to_sale'
);

select is(
  has_function_privilege(
    'anon',
    'private.post_sale_core(uuid,public.sale_channel,text,jsonb,jsonb,numeric,text,uuid,jsonb,boolean,boolean,numeric,boolean,boolean)',
    'execute'
  ),
  false,
  'anon no puede ejecutar el núcleo privado'
);

select is(
  has_function_privilege(
    'authenticated',
    'public.post_sale(text,jsonb,jsonb,numeric,text,uuid)',
    'execute'
  ),
  true,
  'post_sale conserva el grant para authenticated'
);

-- ---------------------------------------------------------------------------
-- 2. Successful conversion honors frozen prices and releases reservations.
-- ---------------------------------------------------------------------------
select ok(
  _cvt_create_order(
    'cvt-order-a',
    jsonb_build_array(
      jsonb_build_object('product_id', _cvt_prod('CVT-P5'), 'quantity', 2),
      jsonb_build_object('product_id', _cvt_prod('CVT-P2'), 'quantity', 1)
    )
  ) is not null,
  'pedido A creado'
);

select is(
  (select total from public.orders where idempotency_key = 'cvt-order-a'),
  230.00::numeric,
  'pedido A calculado en servidor'
);

select _cvt_mark_paid(
  (select id from public.orders where idempotency_key = 'cvt-order-a'),
  'manual_qr',
  230.00
);

-- Catalog changes after the order: conversion must keep the frozen prices.
update public.products set sale_price = 999.00 where sku = 'CVT-P5';
update public.products set sale_price = 888.00 where sku = 'CVT-P2';

select _cvt_claim('11111111-1111-1111-1111-111111111111');

select ok(
  public.convert_order_to_sale(
    (select id from public.orders where idempotency_key = 'cvt-order-a')
  ) is not null,
  'convierte un pedido pagado en venta'
);

select is(
  (select s.channel
   from public.sales s
   join public.orders o on o.sale_id = s.id
   where o.idempotency_key = 'cvt-order-a'),
  'ONLINE'::public.sale_channel,
  'la venta queda marcada con canal ONLINE'
);

select is(
  (select s.total
   from public.sales s
   join public.orders o on o.sale_id = s.id
   where o.idempotency_key = 'cvt-order-a'),
  230.00::numeric,
  'la venta conserva el total del pedido'
);

select is(
  (select s.cashier_id
   from public.sales s
   join public.orders o on o.sale_id = s.id
   where o.idempotency_key = 'cvt-order-a'),
  '11111111-1111-1111-1111-111111111111'::uuid,
  'la venta registra al staff que convierte'
);

select is(
  (select count(*)
   from public.sale_items si
   join public.orders o on o.sale_id = si.sale_id
   where o.idempotency_key = 'cvt-order-a'),
  2::bigint,
  'la venta tiene una línea por ítem del pedido'
);

select is(
  (select si.unit_price
   from public.sale_items si
   join public.orders o on o.sale_id = si.sale_id
   where o.idempotency_key = 'cvt-order-a'
     and si.sku_snapshot = 'CVT-P5'),
  100.00::numeric,
  'la venta honra el precio congelado de CVT-P5'
);

select is(
  (select si.unit_price
   from public.sale_items si
   join public.orders o on o.sale_id = si.sale_id
   where o.idempotency_key = 'cvt-order-a'
     and si.sku_snapshot = 'CVT-P2'),
  30.00::numeric,
  'la venta honra el precio congelado de CVT-P2'
);

select is(
  (select ib.quantity_on_hand from public.inventory_balances ib
   where ib.product_id = _cvt_prod('CVT-P5')),
  8.000::numeric,
  'descuenta el stock real de CVT-P5'
);

select is(
  (select ib.quantity_on_hand from public.inventory_balances ib
   where ib.product_id = _cvt_prod('CVT-P2')),
  4.000::numeric,
  'descuenta el stock real de CVT-P2'
);

select is(
  (select count(*) from public.stock_reservations sr
   where sr.order_id = (select id from public.orders where idempotency_key = 'cvt-order-a')
     and sr.released_at is null),
  0::bigint,
  'libera todas las reservas del pedido'
);

select is(
  (select sp.method
   from public.sale_payments sp
   join public.orders o on o.sale_id = sp.sale_id
   where o.idempotency_key = 'cvt-order-a'),
  'QR'::public.payment_method,
  'mapea manual_qr a QR'
);

select is(
  (select count(*)
   from public.cash_movements cm
   join public.orders o on o.sale_id = cm.reference_id
   where o.idempotency_key = 'cvt-order-a'),
  0::bigint,
  'un prepago QR no mueve la caja'
);

-- ---------------------------------------------------------------------------
-- 3. Idempotency: a second call returns the same sale and changes nothing.
-- ---------------------------------------------------------------------------
select is(
  public.convert_order_to_sale(
    (select id from public.orders where idempotency_key = 'cvt-order-a')
  ),
  (select sale_id from public.orders where idempotency_key = 'cvt-order-a'),
  'el reintento devuelve la misma venta'
);

select is(
  (select count(*) from public.sales
   where idempotency_key = 'order:' || (select id::text from public.orders where idempotency_key = 'cvt-order-a')),
  1::bigint,
  'solo existe una venta para el pedido'
);

select is(
  (select count(*)
   from public.sale_items si
   join public.orders o on o.sale_id = si.sale_id
   where o.idempotency_key = 'cvt-order-a'),
  2::bigint,
  'el detalle no se duplica'
);

select is(
  (select ib.quantity_on_hand from public.inventory_balances ib
   where ib.product_id = _cvt_prod('CVT-P5')),
  8.000::numeric,
  'el stock no se descuenta dos veces'
);

select is(
  (select count(*)
   from public.inventory_movements im
   join public.orders o on o.sale_id = im.reference_id
   where o.idempotency_key = 'cvt-order-a'
     and im.movement_type = 'SALE'),
  2::bigint,
  'no se duplican los movimientos de inventario'
);

-- ---------------------------------------------------------------------------
-- 4. The POS entry point still works and keeps the POS channel.
-- ---------------------------------------------------------------------------
select ok(
  public.post_sale(
    'cvt-pos-1',
    jsonb_build_array(jsonb_build_object('product_id', _cvt_prod('CVT-P3'), 'quantity', 1)),
    jsonb_build_array(jsonb_build_object('method', 'CASH', 'amount', 10.00)),
    0,
    null,
    null
  ) is not null,
  'post_sale sigue registrando ventas del POS'
);

select is(
  (select channel from public.sales where idempotency_key = 'cvt-pos-1'),
  'POS'::public.sale_channel,
  'la venta del POS conserva el canal POS'
);

select is(
  (select ib.quantity_on_hand from public.inventory_balances ib
   where ib.product_id = _cvt_prod('CVT-P3')),
  49.000::numeric,
  'post_sale descuenta stock del POS'
);

select is(
  public.post_sale(
    'cvt-pos-1',
    jsonb_build_array(jsonb_build_object('product_id', _cvt_prod('CVT-P3'), 'quantity', 1)),
    jsonb_build_array(jsonb_build_object('method', 'CASH', 'amount', 10.00)),
    0,
    null,
    null
  ),
  (select id from public.sales where idempotency_key = 'cvt-pos-1'),
  'post_sale sigue siendo idempotente'
);

select is(
  (select count(*)
   from public.cash_movements cm
   where cm.reference_id = (select id from public.sales where idempotency_key = 'cvt-pos-1')),
  1::bigint,
  'post_sale conserva el movimiento de caja'
);

select is(
  (select count(*)
   from public.sale_items si
   where si.sale_id = (select id from public.sales where idempotency_key = 'cvt-pos-1')),
  1::bigint,
  'post_sale no duplica el detalle en el reintento'
);

-- Manager discount cap is still enforced by the POS path.
select _cvt_claim('22222222-2222-2222-2222-222222222222');

select throws_ok(
  $$
  select public.post_sale(
    'cvt-pos-manager-discount',
    jsonb_build_array(jsonb_build_object('product_id', _cvt_prod('CVT-P1'), 'quantity', 1)),
    jsonb_build_array(jsonb_build_object('method', 'CASH', 'amount', 85.00)),
    15.00,
    null,
    null
  );
  $$,
  '42501',
  'El descuento supera el límite permitido',
  'MANAGER sigue limitado al 10 % en el POS'
);

select _cvt_claim('33333333-3333-3333-3333-333333333333');

select throws_ok(
  $$
  select public.post_sale(
    'cvt-pos-cashier-discount',
    jsonb_build_array(jsonb_build_object('product_id', _cvt_prod('CVT-P1'), 'quantity', 1)),
    jsonb_build_array(jsonb_build_object('method', 'CASH', 'amount', 95.00)),
    5.00,
    null,
    null
  );
  $$,
  '42501',
  'El cajero no puede aplicar descuentos',
  'CASHIER sigue sin poder aplicar descuentos en el POS'
);

-- ---------------------------------------------------------------------------
-- 5. pay_at_store moves cash; QR does not.
-- ---------------------------------------------------------------------------
select _cvt_claim('11111111-1111-1111-1111-111111111111');

select ok(
  _cvt_create_order(
    'cvt-order-b',
    jsonb_build_array(jsonb_build_object('product_id', _cvt_prod('CVT-P3'), 'quantity', 2))
  ) is not null,
  'pedido B creado'
);

select _cvt_mark_paid(
  (select id from public.orders where idempotency_key = 'cvt-order-b'),
  'pay_at_store',
  20.00
);

select ok(
  public.convert_order_to_sale(
    (select id from public.orders where idempotency_key = 'cvt-order-b')
  ) is not null,
  'convierte un pedido pagado en tienda'
);

select is(
  (select sp.method
   from public.sale_payments sp
   join public.orders o on o.sale_id = sp.sale_id
   where o.idempotency_key = 'cvt-order-b'),
  'CASH'::public.payment_method,
  'mapea pay_at_store a CASH'
);

select is(
  (select count(*)
   from public.cash_movements cm
   join public.orders o on o.sale_id = cm.reference_id
   where o.idempotency_key = 'cvt-order-b'),
  1::bigint,
  'pay_at_store mueve la caja'
);

select is(
  (select cm.amount
   from public.cash_movements cm
   join public.orders o on o.sale_id = cm.reference_id
   where o.idempotency_key = 'cvt-order-b'),
  20.00::numeric,
  'el movimiento de caja usa el monto del pedido'
);

select is(
  (select ib.quantity_on_hand from public.inventory_balances ib
   where ib.product_id = _cvt_prod('CVT-P3')),
  47.000::numeric,
  'pay_at_store descuenta el stock real'
);

-- ---------------------------------------------------------------------------
-- 6. Failure is atomic: no sale, no stock change, reservation stays active.
-- ---------------------------------------------------------------------------
select ok(
  _cvt_create_order(
    'cvt-order-fail',
    jsonb_build_array(jsonb_build_object('product_id', _cvt_prod('CVT-P4'), 'quantity', 2))
  ) is not null,
  'pedido de fallo creado'
);

select _cvt_mark_paid(
  (select id from public.orders where idempotency_key = 'cvt-order-fail'),
  'manual_transfer',
  80.00
);

-- Sell most of the reserved stock at the counter before conversion.
insert into public.inventory_movements (
  product_id, movement_type, quantity_delta, balance_before, balance_after, reason
)
values (_cvt_prod('CVT-P4'), 'ADJUSTMENT', -9, 0, 0, 'CVT test shrink');

select throws_ok(
  $$
  select public.convert_order_to_sale(
    (select id from public.orders where idempotency_key = 'cvt-order-fail')
  );
  $$,
  '23514',
  'Stock insuficiente: disponible 1.000, movimiento -2.000',
  'falla si el stock real ya no alcanza'
);

select is(
  (select sale_id from public.orders where idempotency_key = 'cvt-order-fail'),
  null::uuid,
  'una conversión fallida no guarda sale_id'
);

select is(
  (select count(*) from public.sales
   where idempotency_key = 'order:' || (select id::text from public.orders where idempotency_key = 'cvt-order-fail')),
  0::bigint,
  'una conversión fallida no crea venta'
);

select is(
  (select ib.quantity_on_hand from public.inventory_balances ib
   where ib.product_id = _cvt_prod('CVT-P4')),
  1.000::numeric,
  'una conversión fallida no descuenta stock'
);

select is(
  (select count(*) from public.stock_reservations sr
   where sr.order_id = (select id from public.orders where idempotency_key = 'cvt-order-fail')
     and sr.released_at is null),
  1::bigint,
  'una conversión fallida conserva la reserva activa'
);

-- ---------------------------------------------------------------------------
-- 7. State and payment validation.
-- ---------------------------------------------------------------------------
select ok(
  _cvt_create_order(
    'cvt-order-pending',
    jsonb_build_array(jsonb_build_object('product_id', _cvt_prod('CVT-P1'), 'quantity', 1))
  ) is not null,
  'pedido pendiente creado'
);

select throws_ok(
  $$
  select public.convert_order_to_sale(
    (select id from public.orders where idempotency_key = 'cvt-order-pending')
  );
  $$,
  '22023',
  'pedido_no_pagado: el pedido debe estar pagado para convertirse en venta',
  'rechaza un pedido no pagado'
);

select ok(
  _cvt_create_order(
    'cvt-order-cancelled',
    jsonb_build_array(jsonb_build_object('product_id', _cvt_prod('CVT-P1'), 'quantity', 1))
  ) is not null,
  'pedido cancelado creado'
);

select _cvt_mark_paid(
  (select id from public.orders where idempotency_key = 'cvt-order-cancelled'),
  'manual_qr',
  100.00
);

update public.orders
set fulfillment_status = 'cancelled'
where idempotency_key = 'cvt-order-cancelled';

select throws_ok(
  $$
  select public.convert_order_to_sale(
    (select id from public.orders where idempotency_key = 'cvt-order-cancelled')
  );
  $$,
  '22023',
  'pedido_cancelado: un pedido cancelado no se puede convertir en venta',
  'rechaza un pedido cancelado'
);

select ok(
  _cvt_create_order(
    'cvt-order-mgr-discount',
    jsonb_build_array(jsonb_build_object('product_id', _cvt_prod('CVT-P1'), 'quantity', 1)),
    20.00
  ) is not null,
  'pedido con descuento de MANAGER creado'
);

select _cvt_mark_paid(
  (select id from public.orders where idempotency_key = 'cvt-order-mgr-discount'),
  'manual_qr',
  80.00
);

select _cvt_claim('22222222-2222-2222-2222-222222222222');

select throws_ok(
  $$
  select public.convert_order_to_sale(
    (select id from public.orders where idempotency_key = 'cvt-order-mgr-discount')
  );
  $$,
  '42501',
  'El descuento supera el límite permitido',
  'MANAGER no puede aprobar más del 10 %'
);

select ok(
  _cvt_create_order(
    'cvt-order-adm-discount',
    jsonb_build_array(jsonb_build_object('product_id', _cvt_prod('CVT-P1'), 'quantity', 1)),
    20.00
  ) is not null,
  'pedido con descuento de ADMIN creado'
);

select _cvt_mark_paid(
  (select id from public.orders where idempotency_key = 'cvt-order-adm-discount'),
  'manual_qr',
  80.00
);

select _cvt_claim('11111111-1111-1111-1111-111111111111');

select ok(
  public.convert_order_to_sale(
    (select id from public.orders where idempotency_key = 'cvt-order-adm-discount')
  ) is not null,
  'ADMIN puede aprobar hasta admin_discount_limit'
);

select is(
  (select s.total
   from public.sales s
   join public.orders o on o.sale_id = s.id
   where o.idempotency_key = 'cvt-order-adm-discount'),
  80.00::numeric,
  'la venta respeta el descuento aprobado'
);

select ok(
  _cvt_create_order(
    'cvt-order-cashier-discount',
    jsonb_build_array(jsonb_build_object('product_id', _cvt_prod('CVT-P1'), 'quantity', 1)),
    5.00
  ) is not null,
  'pedido con descuento para CASHIER creado'
);

select _cvt_mark_paid(
  (select id from public.orders where idempotency_key = 'cvt-order-cashier-discount'),
  'manual_qr',
  95.00
);

select _cvt_claim('33333333-3333-3333-3333-333333333333');

select throws_ok(
  $$
  select public.convert_order_to_sale(
    (select id from public.orders where idempotency_key = 'cvt-order-cashier-discount')
  );
  $$,
  '42501',
  'El cajero no puede aprobar descuentos del storefront',
  'CASHIER no puede aprobar descuentos del storefront'
);

select ok(
  _cvt_create_order(
    'cvt-order-payment-mismatch',
    jsonb_build_array(jsonb_build_object('product_id', _cvt_prod('CVT-P1'), 'quantity', 1))
  ) is not null,
  'pedido con pago incompleto creado'
);

select _cvt_mark_paid(
  (select id from public.orders where idempotency_key = 'cvt-order-payment-mismatch'),
  'manual_transfer',
  50.00
);

select _cvt_claim('11111111-1111-1111-1111-111111111111');

select throws_ok(
  $$
  select public.convert_order_to_sale(
    (select id from public.orders where idempotency_key = 'cvt-order-payment-mismatch')
  );
  $$,
  '22023',
  'pagos_no_coinciden: los pagos confirmados (50.00) no cubren el total del pedido (100.00)',
  'rechaza pagos que no cubren el total'
);

select * from finish();
rollback;
