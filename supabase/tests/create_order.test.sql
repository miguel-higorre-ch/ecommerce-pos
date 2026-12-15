-- F1-06 acceptance tests: create_order RPC
-- Run with: npx supabase test db supabase/tests/create_order.test.sql
begin;

create extension if not exists pgtap with schema extensions;

select plan(51);

-- ---------------------------------------------------------------------------
-- Fixtures (all rolled back at the end)
-- ---------------------------------------------------------------------------
insert into public.categories (name) values ('CreateOrder Test Category');
insert into public.brands (name) values ('CreateOrder Test Brand');

-- Units: one fractional, one integer (use unique abbreviations to avoid conflicts)
insert into public.units_of_measure (name, abbreviation, allows_fraction)
values ('CO Test Metro', 'CO_M', true),
       ('CO Test Pieza', 'CO_PZA', false);

-- Products
insert into public.products (
  sku, name, description, category_id, brand_id, unit_id,
  cost_price, sale_price, minimum_stock, is_active, is_published
)
values
  (
    'CO-PROD-01',
    'Cable 2.5mm (por metro)',
    'Cable fraccionario',
    (select id from public.categories where name = 'CreateOrder Test Category'),
    (select id from public.brands where name = 'CreateOrder Test Brand'),
    (select id from public.units_of_measure where abbreviation = 'CO_M'),
    5.00, 15.00, 10, true, true
  ),
  (
    'CO-PROD-02',
    'Martillo 500g',
    'Martillo entero',
    (select id from public.categories where name = 'CreateOrder Test Category'),
    (select id from public.brands where name = 'CreateOrder Test Brand'),
    (select id from public.units_of_measure where abbreviation = 'CO_PZA'),
    20.00, 50.00, 5, true, true
  ),
  (
    'CO-PROD-03',
    'Taladro 600W',
    'Taladro publicado',
    (select id from public.categories where name = 'CreateOrder Test Category'),
    (select id from public.brands where name = 'CreateOrder Test Brand'),
    (select id from public.units_of_measure where abbreviation = 'CO_PZA'),
    100.00, 250.00, 2, true, true
  ),
  (
    'CO-PROD-04',
    'Producto No Publicado',
    'No debe poder pedirse',
    (select id from public.categories where name = 'CreateOrder Test Category'),
    (select id from public.brands where name = 'CreateOrder Test Brand'),
    (select id from public.units_of_measure where abbreviation = 'CO_PZA'),
    10.00, 30.00, 5, true, false
  ),
  (
    'CO-PROD-05',
    'Producto Inactivo',
    'No debe poder pedirse',
    (select id from public.categories where name = 'CreateOrder Test Category'),
    (select id from public.brands where name = 'CreateOrder Test Brand'),
    (select id from public.units_of_measure where abbreviation = 'CO_PZA'),
    10.00, 30.00, 5, false, true
  );

-- Stock: 100 units each for published products
insert into public.inventory_movements (product_id, movement_type, quantity_delta, balance_before, balance_after)
select id, 'OPENING', 100, 0, 0
from public.products
where sku in ('CO-PROD-01', 'CO-PROD-02', 'CO-PROD-03');

-- Storefront settings for testing
insert into public.storefront_settings (key, value) values
  ('order_expiry_hours', '24'::jsonb),
  ('max_items_per_order', '5'::jsonb)
on conflict (key) do update set value = excluded.value;

-- ---------------------------------------------------------------------------
-- Helper function to get product ID by SKU
-- ---------------------------------------------------------------------------
create or replace function _test_get_prod_id(p_sku text)
returns uuid
language sql
stable
as $$
  select id from public.products where sku = p_sku;
$$;

-- Helper function to get unit ID by abbreviation
create or replace function _test_get_unit_id(p_abbreviation text)
returns uuid
language sql
stable
as $$
  select id from public.units_of_measure where abbreviation = p_abbreviation;
$$;

-- Grant SELECT on products to anon for the helper function
grant select on public.products to anon;
grant select on public.units_of_measure to anon;

-- ---------------------------------------------------------------------------
-- Capture dynamic UUIDs for exact error message matching
-- ---------------------------------------------------------------------------
do $$
declare
  v_unit_pza_id uuid;
  v_prod_02_id uuid;
  v_prod_04_id uuid;
  v_prod_05_id uuid;
  v_prod_01_id uuid;
begin
  v_unit_pza_id := _test_get_unit_id('CO_PZA');
  v_prod_02_id := _test_get_prod_id('CO-PROD-02');
  v_prod_04_id := _test_get_prod_id('CO-PROD-04');
  v_prod_05_id := _test_get_prod_id('CO-PROD-05');
  v_prod_01_id := _test_get_prod_id('CO-PROD-01');

  -- Store in temporary table for use in tests
  create temp table _test_error_data (
    key text primary key,
    value text
  ) on commit drop;

  insert into _test_error_data (key, value) values
    ('unit_pza_id', v_unit_pza_id::text),
    ('prod_02_id', v_prod_02_id::text),
    ('prod_04_id', v_prod_04_id::text),
    ('prod_05_id', v_prod_05_id::text),
    ('prod_01_id', v_prod_01_id::text);
end $$;

-- ---------------------------------------------------------------------------
-- Test 1: Basic successful order creation
-- ---------------------------------------------------------------------------
select ok(
  (public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000001',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 2)
      )
    ),
    'test-idempotency-001'
  )->>'order_number') is not null,
  'crea pedido exitoso y retorna order_number'
);

select is(
  jsonb_typeof(public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000001',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 2)
      )
    ),
    'test-idempotency-001'
  )),
  'object',
  'retorna JSON object con order_number, public_token, total, expires_at'
);

-- ---------------------------------------------------------------------------
-- Test 2: Idempotency - same key returns existing order
-- ---------------------------------------------------------------------------
select is(
  (public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000002',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-02'), 'quantity', 1)
      )
    ),
    'test-idempotency-002'
  ))->>'order_number',
  (public.create_order(
    jsonb_build_object(
      'customer_name', 'Different User',
      'customer_phone', '70000003',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-02'), 'quantity', 5)
      )
    ),
    'test-idempotency-002'
  ))->>'order_number',
  'idempotency: mismo order_number en reintento'
);

select is(
  (public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000002',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-02'), 'quantity', 1)
      )
    ),
    'test-idempotency-002'
  ))->>'public_token',
  (public.create_order(
    jsonb_build_object(
      'customer_name', 'Different User',
      'customer_phone', '70000003',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-02'), 'quantity', 5)
      )
    ),
    'test-idempotency-002'
  ))->>'public_token',
  'idempotency: mismo public_token en reintento'
);

select is(
  (public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000002',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-02'), 'quantity', 1)
      )
    ),
    'test-idempotency-002'
  ))->>'total',
  (public.create_order(
    jsonb_build_object(
      'customer_name', 'Different User',
      'customer_phone', '70000003',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-02'), 'quantity', 5)
      )
    ),
    'test-idempotency-002'
  ))->>'total',
  'idempotency: mismo total en reintento (ignora segundo payload)'
);

-- ---------------------------------------------------------------------------
-- Test 3: Price manipulation ignored - server recalculates from products
-- ---------------------------------------------------------------------------
select is(
  (public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000004',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 3, 'price', 999.99)
      )
    ),
    'test-idempotency-003'
  ))->>'total',
  (15.00 * 3)::text,
  'precio manipulado en payload se ignora; usa sale_price del servidor'
);

-- ---------------------------------------------------------------------------
-- Test 4: Fractional quantity allowed for fractional unit
-- ---------------------------------------------------------------------------
select is(
  (public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000005',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 2.5)
      )
    ),
    'test-idempotency-004'
  ))->>'total',
  round(15.00 * 2.5, 2)::text,
  'cantidad fraccionaria permitida para unidad CO_M (allows_fraction=true)'
);

-- ---------------------------------------------------------------------------
-- Test 5: Fractional quantity REJECTED for integer unit
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000006',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-02'), 'quantity', 1.5)
      )
    ),
    'test-idempotency-005'
  );
  $$,
  '22023',
  'items: cantidad fraccionaria no permitida para unidad .+ \\(producto: CO-PROD-02\\)',
  'cantidad fraccionaria rechazada para unidad CO_PZA (allows_fraction=false)'
);

-- ---------------------------------------------------------------------------
-- Test 6: qty <= 0 rejected
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000007',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-02'), 'quantity', 0)
      )
    ),
    'test-idempotency-006'
  );
  $$,
  '22023',
  'items: quantity debe ser > 0',
  'quantity <= 0 rechazado'
);

-- ---------------------------------------------------------------------------
-- Test 7: Product not published rejected
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000008',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-04'), 'quantity', 1)
      )
    ),
    'test-idempotency-007'
  );
  $$,
  '22023',
  'producto_no_disponible: producto no publicado en la tienda \\(sku: CO-PROD-04\\)',
  'producto no publicado rechazado'
);

-- ---------------------------------------------------------------------------
-- Test 8: Product not active rejected
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000009',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-05'), 'quantity', 1)
      )
    ),
    'test-idempotency-008'
  );
  $$,
  '22023',
  'producto_no_disponible: producto no activo \\(sku: CO-PROD-05\\)',
  'producto inactivo rechazado'
);

-- ---------------------------------------------------------------------------
-- Test 9: sin_stock error when quantity > available
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000010',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 999)
      )
    ),
    'test-idempotency-009'
  );
  $$,
  '22023',
  'sin_stock: disponible .+, solicitado 999 \\(sku: CO-PROD-01\\)',
  'sin_stock error cuando cantidad > disponible'
);

-- ---------------------------------------------------------------------------
-- Test 10: delivery requires delivery_address
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000011',
      'delivery_method', 'delivery',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1)
      )
    ),
    'test-idempotency-010'
  );
  $$,
  '22023',
  'delivery_address es obligatorio para delivery',
  'delivery sin address rechazado'
);

-- ---------------------------------------------------------------------------
-- Test 11: max_items_per_order limit enforced
-- ---------------------------------------------------------------------------
-- Create additional products for max_items test (starting from 10 to avoid conflicts)
do $$
declare
  v_cat_id uuid := (select id from public.categories where name = 'CreateOrder Test Category');
  v_brand_id uuid := (select id from public.brands where name = 'CreateOrder Test Brand');
  v_unit_id uuid := (select id from public.units_of_measure where abbreviation = 'CO_PZA');
  v_prod_id uuid;
begin
  for i in 10..15 loop
    insert into public.products (
      sku, name, category_id, brand_id, unit_id,
      cost_price, sale_price, minimum_stock, is_active, is_published
    )
    values (
      'CO-PROD-' || i,
      'Producto MaxItems ' || i,
      v_cat_id, v_brand_id, v_unit_id,
      10.00, 20.00, 5, true, true
    )
    returning id into v_prod_id;

    insert into public.inventory_movements (product_id, movement_type, quantity_delta, balance_before, balance_after)
    values (v_prod_id, 'OPENING', 100, 0, 0);
  end loop;
end $$;

select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000012',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1),
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-02'), 'quantity', 1),
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-03'), 'quantity', 1),
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-10'), 'quantity', 1),
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-11'), 'quantity', 1),
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-12'), 'quantity', 1)
      )
    ),
    'test-idempotency-011'
  );
  $$,
  '22023',
  'excede el máximo',
  'max_items_per_order límite excedido rechazado'
);

-- ---------------------------------------------------------------------------
-- Test 12: Duplicate product_id in payload rejected
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000013',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1),
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 2)
      )
    ),
    'test-idempotency-012'
  );
  $$,
  '22023',
  'items: no se puede repetir el mismo producto',
  'product_id duplicado en payload rechazado'
);

-- ---------------------------------------------------------------------------
-- Test 13: Order with multiple products - subtotal calculated correctly
-- ---------------------------------------------------------------------------
select is(
  (public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000014',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 2),
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-02'), 'quantity', 1)
      )
    ),
    'test-idempotency-013'
  ))->>'total',
  ((15.00 * 2) + (50.00 * 1))::text,
  'múltiples productos: total = sum(unit_price * qty)'
);

-- ---------------------------------------------------------------------------
-- Test 14: Stock reservation created and available_qty reduced
-- ---------------------------------------------------------------------------
do $$
declare
  v_avail_before numeric;
  v_avail_after numeric;
begin
  select available_qty into v_avail_before
  from public.storefront_products
  where sku = 'CO-PROD-03';

  perform public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000015',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-03'), 'quantity', 10)
      )
    ),
    'test-idempotency-014'
  );

  select available_qty into v_avail_after
  from public.storefront_products
  where sku = 'CO-PROD-03';

  perform is(v_avail_after, v_avail_before - 10, 'stock_reservations: available_qty baja tras crear pedido');
end $$;

-- ---------------------------------------------------------------------------
-- Test 15: Full rollback when one item fails (all-or-nothing)
-- ---------------------------------------------------------------------------
do $$
declare
  v_count_orders int;
  v_count_items int;
  v_count_reservations int;
begin
  begin
    perform public.create_order(
      jsonb_build_object(
        'customer_name', 'Test User',
        'customer_phone', '70000016',
        'delivery_method', 'pickup',
        'items', jsonb_build_array(
          jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1),
          jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-04'), 'quantity', 1)
        )
      ),
      'test-idempotency-015'
    );
    perform ok(false, 'pedido con un item fallido debe fallar completo');
  exception when others then
    -- Verify nothing was created
    select count(*) into v_count_orders from public.orders where idempotency_key = 'test-idempotency-015';
    select count(*) into v_count_items from public.order_items oi
      join public.orders o on o.id = oi.order_id
      where o.idempotency_key = 'test-idempotency-015';
    select count(*) into v_count_reservations from public.stock_reservations sr
      join public.orders o on o.id = sr.order_id
      where o.idempotency_key = 'test-idempotency-015';

    perform is(v_count_orders, 0, 'rollback: no se crea order');
    perform is(v_count_items, 0, 'rollback: no se crean order_items');
    perform is(v_count_reservations, 0, 'rollback: no se crean stock_reservations');
  end;
end $$;

-- ---------------------------------------------------------------------------
-- Test 16: discount_total validated against subtotal
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000017',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1)
      ),
      'discount_total', 100.00
    ),
    'test-idempotency-016'
  );
  $$,
  '22023',
  'discount_total no puede superar el subtotal',
  'discount_total > subtotal rechazado'
);

-- ---------------------------------------------------------------------------
-- Test 17: expires_at calculated from order_expiry_hours setting
-- ---------------------------------------------------------------------------
do $$
declare
  r jsonb;
  v_expires_at timestamptz;
  v_expected_min timestamptz := now() + interval '23 hours';
  v_expected_max timestamptz := now() + interval '25 hours';
begin
  r := public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000018',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1)
      )
    ),
    'test-idempotency-017'
  );
  v_expires_at := (r->>'expires_at')::timestamptz;
  perform ok(v_expires_at >= v_expected_min and v_expires_at <= v_expected_max, 'expires_at calculado correctamente desde order_expiry_hours (24h)');
end $$;

-- ---------------------------------------------------------------------------
-- Test 18: Returns correct fields in response
-- ---------------------------------------------------------------------------
do $$
declare
  r jsonb;
begin
  r := public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000019',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1)
      )
    ),
    'test-idempotency-018'
  );
  perform ok(r ? 'order_number', 'respuesta incluye order_number');
  perform ok(r ? 'public_token', 'respuesta incluye public_token');
  perform ok(r ? 'total', 'respuesta incluye total');
  perform ok(r ? 'expires_at', 'respuesta incluye expires_at');
  perform ok((r->>'order_number') ~ '^\d+$', 'order_number es numérico');
  perform ok((r->>'public_token') ~ '^[0-9a-f-]{36}$', 'public_token es UUID');
end $$;

-- ---------------------------------------------------------------------------
-- Test 19: order_items have frozen unit_price (snapshot)
-- ---------------------------------------------------------------------------
do $$
declare
  v_unit_price numeric;
begin
  perform public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000020',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1)
      )
    ),
    'test-idempotency-019'
  );
  select unit_price into v_unit_price
  from public.order_items
  where order_id = (select id from public.orders where idempotency_key = 'test-idempotency-019');
  perform is(v_unit_price, 15.00, 'order_items.unit_price congelado al precio del servidor (15.00)');
end $$;

-- ---------------------------------------------------------------------------
-- Test 20: stock_reservations linked to order
-- ---------------------------------------------------------------------------
do $$
declare
  v_res_qty numeric;
begin
  perform public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000021',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 3)
      )
    ),
    'test-idempotency-020'
  );
  select quantity into v_res_qty
  from public.stock_reservations
  where order_id = (select id from public.orders where idempotency_key = 'test-idempotency-020');
  perform is(v_res_qty, 3::numeric, 'stock_reservations.quantity coincide con order_items.quantity');
  perform ok(not exists (select 1 from public.stock_reservations where order_id = (select id from public.orders where idempotency_key = 'test-idempotency-020') and released_at is not null), 'stock_reservations.released_at es NULL (activa)');
end $$;

-- ---------------------------------------------------------------------------
-- Test 21: only service_role can execute create_order and the rate limiter
-- (F1-23: the Lambda is the only public entry point; public keys cannot bypass
-- captcha/rate limits by calling the RPC directly)
-- ---------------------------------------------------------------------------
select is(
  has_function_privilege('anon', 'public.create_order(jsonb,text)', 'execute'),
  false,
  'anon cannot execute create_order'
);
select is(
  has_function_privilege('authenticated', 'public.create_order(jsonb,text)', 'execute'),
  false,
  'authenticated cannot execute create_order'
);
select is(
  has_function_privilege('service_role', 'public.create_order(jsonb,text)', 'execute'),
  true,
  'service_role can execute create_order'
);
select is(
  has_function_privilege('anon', 'public.consume_order_rate_limit(text,integer,integer)', 'execute'),
  false,
  'anon cannot execute consume_order_rate_limit'
);
select is(
  has_function_privilege('service_role', 'public.consume_order_rate_limit(text,integer,integer)', 'execute'),
  true,
  'service_role can execute consume_order_rate_limit'
);

-- ---------------------------------------------------------------------------
-- Test 22: payload_invalido for missing customer_name
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_phone', '70000023',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1)
      )
    ),
    'test-idempotency-022'
  );
  $$,
  '22023',
  'customer_name es obligatorio',
  'customer_name obligatorio'
);

-- ---------------------------------------------------------------------------
-- Test 23: payload_invalido for missing customer_phone
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1)
      )
    ),
    'test-idempotency-023'
  );
  $$,
  '22023',
  'customer_phone es obligatorio',
  'customer_phone obligatorio'
);

-- ---------------------------------------------------------------------------
-- Test 24: payload_invalido for empty items array
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000024',
      'delivery_method', 'pickup',
      'items', '[]'::jsonb
    ),
    'test-idempotency-024'
  );
  $$,
  '22023',
  'debe ser un array no vacío',
  'items array vacío rechazado'
);

-- ---------------------------------------------------------------------------
-- Test 25: payload_invalido for invalid delivery_method
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000025',
      'delivery_method', 'invalid_method',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1)
      )
    ),
    'test-idempotency-025'
  );
  $$,
  '22023',
  'delivery_method debe ser pickup o delivery',
  'delivery_method inválido rechazado'
);

-- ---------------------------------------------------------------------------
-- Test 26: doc_type validation
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000026',
      'delivery_method', 'pickup',
      'doc_type', 'INVALID',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1)
      )
    ),
    'test-idempotency-026'
  );
  $$,
  '22023',
  'doc_type inválido',
  'doc_type inválido rechazado'
);

-- ---------------------------------------------------------------------------
-- Test 27: idempotency_key required
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000027',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1)
      )
    ),
    ''
  );
  $$,
  '22023',
  'idempotency_key obligatoria',
  'idempotency_key vacía rechazada'
);

-- ---------------------------------------------------------------------------
-- Test 28: Negative quantity rejected
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000028',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', -1)
      )
    ),
    'test-idempotency-028'
  );
  $$,
  '22023',
  'items: quantity debe ser > 0',
  'quantity negativa rechazada'
);

-- ---------------------------------------------------------------------------
-- Test 29: Negative discount_total rejected
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000029',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1)
      ),
      'discount_total', -10.00
    ),
    'test-idempotency-029'
  );
  $$,
  '22023',
  'discount_total no puede ser negativo',
  'discount_total negativo rechazado'
);

-- ---------------------------------------------------------------------------
-- Test 30: Product not found (non-existent UUID)
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
  select public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000030',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', gen_random_uuid(), 'quantity', 1)
      )
    ),
    'test-idempotency-030'
  );
  $$,
  '22023',
  'producto_no_disponible: producto no encontrado',
  'product_id inexistente rechazado'
);

-- ---------------------------------------------------------------------------
-- Test 31: Total calculation with discount_total
-- ---------------------------------------------------------------------------
select is(
  (public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000031',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-02'), 'quantity', 2)
      ),
      'discount_total', 5.00
    ),
    'test-idempotency-031'
  ))->>'total',
  (50.00 * 2 - 5.00)::text,
  'total = subtotal - discount_total'
);

-- ---------------------------------------------------------------------------
-- Test 32: tax_total always 0 in Fase 1
-- ---------------------------------------------------------------------------
do $$
declare
  v_tax_total numeric;
begin
  perform public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000032',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1)
      )
    ),
    'test-idempotency-032'
  );
  select tax_total into v_tax_total
  from public.orders
  where idempotency_key = 'test-idempotency-032';
  perform is(v_tax_total, 0::numeric, 'tax_total = 0 en Fase 1');
end $$;

-- ---------------------------------------------------------------------------
-- Test 33: promotion_code stored
-- ---------------------------------------------------------------------------
do $$
declare
  v_promo text;
begin
  perform public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000033',
      'delivery_method', 'pickup',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1)
      ),
      'promotion_code', 'WELCOME10'
    ),
    'test-idempotency-033'
  );
  select promotion_code into v_promo
  from public.orders
  where idempotency_key = 'test-idempotency-033';
  perform is(v_promo, 'WELCOME10', 'promotion_code guardado en orders');
end $$;

-- ---------------------------------------------------------------------------
-- Test 34: delivery_address stored for delivery
-- ---------------------------------------------------------------------------
do $$
declare
  v_addr text;
begin
  perform public.create_order(
    jsonb_build_object(
      'customer_name', 'Test User',
      'customer_phone', '70000034',
      'delivery_method', 'delivery',
      'delivery_address', 'Calle Falsa 123, La Paz',
      'items', jsonb_build_array(
        jsonb_build_object('product_id', _test_get_prod_id('CO-PROD-01'), 'quantity', 1)
      )
    ),
    'test-idempotency-034'
  );
  select delivery_address into v_addr
  from public.orders
  where idempotency_key = 'test-idempotency-034';
  perform is(v_addr, 'Calle Falsa 123, La Paz', 'delivery_address guardado para delivery');
end $$;

-- ---------------------------------------------------------------------------
-- Test 35: Concurrent orders - exactly one succeeds when stock=1
-- ---------------------------------------------------------------------------
do $$
declare
  v_prod_id uuid;
  v_success_count int := 0;
  v_error_count int := 0;
begin
  -- Create a product with stock=1
  insert into public.products (
    sku, name, category_id, brand_id, unit_id,
    cost_price, sale_price, minimum_stock, is_active, is_published
  )
  values (
    'CO-CONCURRENT-01',
    'Producto Stock 1',
    (select id from public.categories where name = 'CreateOrder Test Category'),
    (select id from public.brands where name = 'CreateOrder Test Brand'),
    (select id from public.units_of_measure where abbreviation = 'CO_PZA'),
    10.00, 20.00, 0, true, true
  );
  v_prod_id := _test_get_prod_id('CO-CONCURRENT-01');

  insert into public.inventory_movements (product_id, movement_type, quantity_delta, balance_before, balance_after)
  values (v_prod_id, 'OPENING', 1, 0, 0);

  -- First order
  begin
    perform public.create_order(
      jsonb_build_object(
        'customer_name', 'User 1',
        'customer_phone', '70000035',
        'delivery_method', 'pickup',
        'items', jsonb_build_array(
          jsonb_build_object('product_id', v_prod_id, 'quantity', 1)
        )
      ),
      'test-concurrent-001'
    );
    v_success_count := v_success_count + 1;
  exception when others then
    v_error_count := v_error_count + 1;
  end;

  -- Second order
  begin
    perform public.create_order(
      jsonb_build_object(
        'customer_name', 'User 2',
        'customer_phone', '70000036',
        'delivery_method', 'pickup',
        'items', jsonb_build_array(
          jsonb_build_object('product_id', v_prod_id, 'quantity', 1)
        )
      ),
      'test-concurrent-002'
    );
    v_success_count := v_success_count + 1;
  exception when others then
    v_error_count := v_error_count + 1;
  end;

  perform is(v_success_count, 1, 'concurrencia stock=1: exactamente 1 pedido exitoso');
  perform is(v_error_count, 1, 'concurrencia stock=1: 1 error sin_stock');
end $$;

-- Clean up helper function
drop function if exists _test_get_prod_id(text);

select * from finish();
rollback;
