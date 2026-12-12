-- F1-02 acceptance tests: publication flag, public view, availability and grants.
-- Run with: npx supabase test db supabase/tests/storefront_products.test.sql
begin;

create extension if not exists pgtap with schema extensions;

select plan(20);

-- ---------------------------------------------------------------------------
-- Fixtures (all rolled back at the end)
-- ---------------------------------------------------------------------------
insert into public.categories (name) values ('F1-02 Test Category');
insert into public.brands (name) values ('F1-02 Test Brand');
insert into public.units_of_measure (name, abbreviation, allows_fraction)
values ('F1-02 Test Unit', 'F1T', false);

insert into public.products (
  sku,
  name,
  description,
  category_id,
  brand_id,
  unit_id,
  cost_price,
  sale_price,
  minimum_stock,
  is_active,
  is_published,
  image_blob_url
)
values
  (
    'F1-02-PUBLISHED',
    'Producto publicado',
    'Descripcion publica',
    (select id from public.categories where name = 'F1-02 Test Category'),
    (select id from public.brands where name = 'F1-02 Test Brand'),
    (select id from public.units_of_measure where name = 'F1-02 Test Unit'),
    10.00,
    25.00,
    5,
    true,
    true,
    'https://example.test/product.png'
  ),
  (
    'F1-02-UNPUBLISHED',
    'Producto no publicado',
    'No debe salir en la tienda',
    (select id from public.categories where name = 'F1-02 Test Category'),
    (select id from public.brands where name = 'F1-02 Test Brand'),
    (select id from public.units_of_measure where name = 'F1-02 Test Unit'),
    10.00,
    25.00,
    5,
    true,
    false,
    null
  ),
  (
    'F1-02-INACTIVE',
    'Producto publicado pero inactivo',
    'No debe salir en la tienda',
    (select id from public.categories where name = 'F1-02 Test Category'),
    (select id from public.brands where name = 'F1-02 Test Brand'),
    (select id from public.units_of_measure where name = 'F1-02 Test Unit'),
    10.00,
    25.00,
    5,
    false,
    true,
    null
  );

-- Stock real inicial: 100 unidades del producto publicado.
insert into public.inventory_movements (
  product_id,
  movement_type,
  quantity_delta,
  balance_before,
  balance_after
)
select id, 'OPENING', 100, 0, 0
from public.products
where sku = 'F1-02-PUBLISHED';

-- ---------------------------------------------------------------------------
-- Flag and view shape
-- ---------------------------------------------------------------------------
select has_column('public', 'products', 'is_published', 'products.is_published existe');
select col_default_is('public', 'products', 'is_published', 'false', 'is_published nace en false');
select col_not_null('public', 'products', 'is_published', 'is_published es NOT NULL');
select has_view('public', 'storefront_products', 'existe la vista storefront_products');

select columns_are(
  'public',
  'storefront_products',
  array[
    'id',
    'sku',
    'name',
    'description',
    'sale_price',
    'image_blob_url',
    'category_name',
    'brand_name',
    'unit_abbreviation',
    'allows_fraction',
    'available_qty'
  ]::name[],
  'la vista expone exactamente el contrato publico'
);

select hasnt_column('public', 'storefront_products', 'cost_price', 'no expone cost_price');
select hasnt_column('public', 'storefront_products', 'average_cost', 'no expone average_cost');
select hasnt_column('public', 'storefront_products', 'minimum_stock', 'no expone minimum_stock');
select hasnt_column('public', 'storefront_products', 'created_by', 'no expone created_by');

-- ---------------------------------------------------------------------------
-- Visibility
-- ---------------------------------------------------------------------------
select is(
  (select count(*) from public.storefront_products where sku = 'F1-02-PUBLISHED'),
  1::bigint,
  'el producto publicado aparece en la vista'
);

select is(
  (select count(*) from public.storefront_products where sku = 'F1-02-UNPUBLISHED'),
  0::bigint,
  'el producto no publicado no aparece en la vista'
);

select is(
  (select count(*) from public.storefront_products where sku = 'F1-02-INACTIVE'),
  0::bigint,
  'el producto inactivo no aparece aunque este publicado'
);

-- ---------------------------------------------------------------------------
-- Availability = stock real - reservas activas
-- ---------------------------------------------------------------------------
select is(
  (select available_qty from public.storefront_products where sku = 'F1-02-PUBLISHED'),
  100::numeric,
  'available_qty inicia en el stock real'
);

insert into public.orders (
  idempotency_key,
  customer_name,
  customer_phone,
  delivery_method,
  subtotal,
  total
)
values ('f1-02-test-order', 'F1-02 Test', '70000000', 'pickup', 750.00, 750.00);

insert into public.stock_reservations (order_id, product_id, quantity)
select o.id, p.id, 30
from public.orders o
cross join public.products p
where o.idempotency_key = 'f1-02-test-order'
  and p.sku = 'F1-02-PUBLISHED';

select is(
  (select available_qty from public.storefront_products where sku = 'F1-02-PUBLISHED'),
  70::numeric,
  'available_qty baja al crear una reserva activa'
);

update public.stock_reservations r
set released_at = now()
where r.product_id = (select id from public.products where sku = 'F1-02-PUBLISHED')
  and r.released_at is null;

select is(
  (select available_qty from public.storefront_products where sku = 'F1-02-PUBLISHED'),
  100::numeric,
  'available_qty vuelve al liberar la reserva'
);

-- ---------------------------------------------------------------------------
-- Grants: anon reads the view only
-- ---------------------------------------------------------------------------
select ok(
  has_table_privilege('anon', 'public.storefront_products', 'select'),
  'anon tiene SELECT sobre la vista'
);

select ok(
  not has_table_privilege('anon', 'public.products', 'select'),
  'anon no tiene SELECT sobre products'
);

select ok(
  not has_table_privilege('anon', 'public.inventory_balances', 'select'),
  'anon no tiene SELECT sobre inventory_balances'
);

select ok(
  not has_table_privilege('anon', 'public.stock_reservations', 'select'),
  'anon no tiene SELECT sobre stock_reservations'
);

set local role anon;
select is(
  (select count(*) from public.storefront_products where sku = 'F1-02-PUBLISHED'),
  1::bigint,
  'anon puede leer la fila publicada a traves de la vista'
);
reset role;

select * from finish();
rollback;
