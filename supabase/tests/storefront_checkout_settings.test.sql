-- F1-15 acceptance tests: public checkout settings and payment method
-- persistence in create_order.
-- Run with: npx supabase test db supabase/tests/storefront_checkout_settings.test.sql
begin;

create extension if not exists pgtap with schema extensions;

select plan(15);

-- ---------------------------------------------------------------------------
-- Fixtures (all rolled back at the end)
-- ---------------------------------------------------------------------------
insert into public.categories (name) values ('F1-15 Test Category');
insert into public.brands (name) values ('F1-15 Test Brand');
insert into public.units_of_measure (name, abbreviation, allows_fraction)
values ('F1-15 Test Unit', 'F15', false);

insert into public.products (
  sku, name, category_id, brand_id, unit_id,
  cost_price, sale_price, minimum_stock, is_active, is_published
)
values (
  'F1-15-PROD-01',
  'Producto checkout',
  (select id from public.categories where name = 'F1-15 Test Category'),
  (select id from public.brands where name = 'F1-15 Test Brand'),
  (select id from public.units_of_measure where abbreviation = 'F15'),
  10.00, 35.00, 5, true, true
);

insert into public.inventory_movements (
  product_id, movement_type, quantity_delta, balance_before, balance_after
)
select id, 'OPENING', 100, 0, 0
from public.products
where sku = 'F1-15-PROD-01';

insert into public.storefront_settings (key, value) values
  ('payment_methods_enabled', '["manual_qr", "manual_transfer", "pay_at_store"]'::jsonb),
  ('pickup_address', '"Retiro F1-15, La Paz"'::jsonb),
  ('order_expiry_hours', '24'::jsonb)
on conflict (key) do update set value = excluded.value;

create temp table _f1_15_results (
  key text primary key,
  result jsonb not null
) on commit drop;

-- ---------------------------------------------------------------------------
-- 1-5: public view and grants
-- ---------------------------------------------------------------------------
select has_view('public', 'storefront_checkout_settings', 'existe la vista pública de configuración de checkout');

select is(
  (select payment_methods_enabled from public.storefront_checkout_settings),
  '["manual_qr", "manual_transfer", "pay_at_store"]'::jsonb,
  'la vista expone los métodos de pago habilitados'
);

select is(
  (select pickup_address from public.storefront_checkout_settings),
  'Retiro F1-15, La Paz',
  'la vista expone la dirección de retiro'
);

select ok(
  has_table_privilege('anon', 'public.storefront_checkout_settings', 'SELECT'),
  'anon puede leer la vista pública de checkout'
);

select ok(
  not has_table_privilege('anon', 'public.storefront_settings', 'SELECT'),
  'anon sigue sin acceso directo a storefront_settings'
);

-- ---------------------------------------------------------------------------
-- 6-9: create_order persists the selected payment method
-- ---------------------------------------------------------------------------
insert into _f1_15_results (key, result)
values (
  'with_method',
  public.create_order(
    jsonb_build_object(
      'customer_name', 'Cliente Checkout',
      'customer_phone', '70010001',
      'delivery_method', 'pickup',
      'payment_method', 'manual_qr',
      'items', jsonb_build_array(
        jsonb_build_object(
          'product_id', (select id from public.products where sku = 'F1-15-PROD-01'),
          'quantity', 2
        )
      )
    ),
    'f1-15-pay-001'
  )
);

select ok(
  (select result->>'order_number' from _f1_15_results where key = 'with_method') is not null,
  'crea el pedido con método de pago habilitado'
);

select is(
  (select count(*)
   from public.order_payments op
   join public.orders o on o.id = op.order_id
   where o.idempotency_key = 'f1-15-pay-001'),
  1::bigint,
  'crea exactamente una fila en order_payments'
);

select is(
  (select op.provider
   from public.order_payments op
   join public.orders o on o.id = op.order_id
   where o.idempotency_key = 'f1-15-pay-001'),
  'manual_qr',
  'order_payments.provider guarda el método elegido'
);

select is(
  (select op.status || ':' || op.amount::text
   from public.order_payments op
   join public.orders o on o.id = op.order_id
   where o.idempotency_key = 'f1-15-pay-001'),
  'pending:' || ((select result->>'total' from _f1_15_results where key = 'with_method')::numeric)::text,
  'el pago queda pendiente por el total del pedido'
);

-- ---------------------------------------------------------------------------
-- 10: disabled payment method rejected
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Cliente Checkout',
      'customer_phone', '70010002',
      'delivery_method', 'pickup',
      'payment_method', 'libelula',
      'items', jsonb_build_array(
        jsonb_build_object(
          'product_id', (select id from public.products where sku = 'F1-15-PROD-01'),
          'quantity', 1
        )
      )
    ),
    'f1-15-pay-002'
  );
  $$,
  '22023',
  'payment_method no habilitado: libelula',
  'rechaza un método de pago no habilitado'
);

-- ---------------------------------------------------------------------------
-- 11-13: payment_method remains optional (F1-06 compatibility)
-- ---------------------------------------------------------------------------
insert into _f1_15_results (key, result)
values (
  'without_method',
  public.create_order(
    jsonb_build_object(
      'customer_name', 'Cliente Checkout',
      'customer_phone', '70010003',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object(
          'product_id', (select id from public.products where sku = 'F1-15-PROD-01'),
          'quantity', 1
        )
      )
    ),
    'f1-15-pay-003'
  )
);

select ok(
  (select result->>'order_number' from _f1_15_results where key = 'without_method') is not null,
  'sin payment_method el pedido se crea igual'
);

select is(
  (select count(*)
   from public.order_payments op
   join public.orders o on o.id = op.order_id
   where o.idempotency_key = 'f1-15-pay-003'),
  0::bigint,
  'sin payment_method no se crea un pago (compatibilidad F1-06)'
);

-- ---------------------------------------------------------------------------
-- 14-16: idempotent retry does not duplicate the payment
-- ---------------------------------------------------------------------------
insert into _f1_15_results (key, result)
values (
  'idem_first',
  public.create_order(
    jsonb_build_object(
      'customer_name', 'Cliente Checkout',
      'customer_phone', '70010004',
      'delivery_method', 'pickup',
      'payment_method', 'manual_qr',
      'items', jsonb_build_array(
        jsonb_build_object(
          'product_id', (select id from public.products where sku = 'F1-15-PROD-01'),
          'quantity', 1
        )
      )
    ),
    'f1-15-pay-004'
  )
);

insert into _f1_15_results (key, result)
values (
  'idem_second',
  public.create_order(
    jsonb_build_object(
      'customer_name', 'Otro Cliente',
      'customer_phone', '70010005',
      'delivery_method', 'pickup',
      'payment_method', 'pay_at_store',
      'items', jsonb_build_array(
        jsonb_build_object(
          'product_id', (select id from public.products where sku = 'F1-15-PROD-01'),
          'quantity', 5
        )
      )
    ),
    'f1-15-pay-004'
  )
);

select is(
  (select result->>'order_number' from _f1_15_results where key = 'idem_second'),
  (select result->>'order_number' from _f1_15_results where key = 'idem_first'),
  'reintento con la misma clave devuelve el mismo pedido'
);

select is(
  (select count(*)
   from public.order_payments op
   join public.orders o on o.id = op.order_id
   where o.idempotency_key = 'f1-15-pay-004'),
  1::bigint,
  'el reintento no duplica order_payments'
);

select is(
  (select op.provider
   from public.order_payments op
   join public.orders o on o.id = op.order_id
   where o.idempotency_key = 'f1-15-pay-004'),
  'manual_qr',
  'el reintento conserva el método original'
);

select * from finish();
rollback;
