-- F1-07 acceptance tests: get_order, create_proof_upload, submit_payment_proof.
-- Run with: npx supabase test db supabase/tests/order_lookup_proof_upload.test.sql
begin;

create extension if not exists pgtap with schema extensions;

select * from no_plan();

-- ---------------------------------------------------------------------------
-- Fixtures (all rolled back at the end)
-- ---------------------------------------------------------------------------
create temp table f1_07_orders (
  key text primary key,
  id uuid not null,
  token uuid not null
);

with o as (
  insert into public.orders (
    customer_name, customer_phone, delivery_method,
    subtotal, total, payment_status, fulfillment_status, expires_at
  )
  values (
    'F1-07 Pending A', '70000101', 'pickup',
    100.00, 100.00, 'pending', 'new', now() + interval '1 hour'
  )
  returning id, public_token
)
insert into f1_07_orders select 'pending_a', id, public_token from o;

with o as (
  insert into public.orders (
    customer_name, customer_phone, delivery_method,
    subtotal, total, payment_status, fulfillment_status, expires_at
  )
  values (
    'F1-07 Pending B', '70000102', 'pickup',
    60.00, 60.00, 'pending', 'new', now() + interval '1 hour'
  )
  returning id, public_token
)
insert into f1_07_orders select 'pending_b', id, public_token from o;

with o as (
  insert into public.orders (
    customer_name, customer_phone, delivery_method,
    subtotal, total, payment_status, fulfillment_status, expires_at
  )
  values (
    'F1-07 Paid', '70000103', 'pickup',
    50.00, 50.00, 'paid', 'new', now() + interval '1 hour'
  )
  returning id, public_token
)
insert into f1_07_orders select 'paid', id, public_token from o;

with o as (
  insert into public.orders (
    customer_name, customer_phone, delivery_method,
    subtotal, total, payment_status, fulfillment_status, expires_at
  )
  values (
    'F1-07 Expired', '70000104', 'pickup',
    40.00, 40.00, 'pending', 'new', now() - interval '1 hour'
  )
  returning id, public_token
)
insert into f1_07_orders select 'expired', id, public_token from o;

with o as (
  insert into public.orders (
    customer_name, customer_phone, delivery_method,
    subtotal, total, payment_status, fulfillment_status, expires_at
  )
  values (
    'F1-07 Cancelled', '70000105', 'pickup',
    30.00, 30.00, 'cancelled', 'cancelled', now() + interval '1 hour'
  )
  returning id, public_token
)
insert into f1_07_orders select 'cancelled', id, public_token from o;

with o as (
  insert into public.orders (
    customer_name, customer_phone, delivery_method,
    subtotal, total, payment_status, fulfillment_status, expires_at
  )
  values (
    'F1-07 Submitted', '70000106', 'pickup',
    65.00, 65.00, 'proof_submitted', 'new', now() + interval '1 hour'
  )
  returning id, public_token
)
insert into f1_07_orders select 'submitted', id, public_token from o;

with o as (
  insert into public.orders (
    customer_name, customer_phone, delivery_method,
    subtotal, total, payment_status, fulfillment_status, expires_at
  )
  values (
    'F1-07 Rejected', '70000107', 'pickup',
    25.00, 25.00, 'rejected', 'new', now() + interval '1 hour'
  )
  returning id, public_token
)
insert into f1_07_orders select 'rejected', id, public_token from o;

-- Items for A (two products) and B (one product with a distinctive name).
insert into public.order_items (
  order_id, product_id, sku_snapshot, name_snapshot, quantity, unit_price, line_total
)
select o.id, p.id, p.sku, p.name, 1, 50.00, 50.00
from f1_07_orders o
join public.products p on p.sku = 'HER-001'
where o.key = 'pending_a';

insert into public.order_items (
  order_id, product_id, sku_snapshot, name_snapshot, quantity, unit_price, line_total
)
select o.id, p.id, p.sku, p.name, 1, 50.00, 50.00
from f1_07_orders o
join public.products p on p.sku = 'HER-002'
where o.key = 'pending_a';

insert into public.order_items (
  order_id, product_id, sku_snapshot, name_snapshot, quantity, unit_price, line_total
)
select o.id, p.id, p.sku, 'Producto de otro pedido', 1, 60.00, 60.00
from f1_07_orders o
join public.products p on p.sku = 'HER-001'
where o.key = 'pending_b';

insert into public.order_payments (order_id, provider, amount, status)
select id, 'manual_qr', 50.00, 'paid'
from f1_07_orders where key = 'paid';

insert into public.order_payments (order_id, provider, amount, status, reject_reason)
select id, 'manual_transfer', 25.00, 'rejected', 'monto no coincide'
from f1_07_orders where key = 'rejected';

create temp table f1_07_paths (
  key text primary key,
  path text not null,
  payload jsonb not null
);

create temp table f1_07_checks (
  key text primary key,
  passed boolean not null
);

-- ---------------------------------------------------------------------------
-- get_order: safe fields only, no cross-order data
-- ---------------------------------------------------------------------------
select is(
  public.get_order(gen_random_uuid()),
  null::jsonb,
  'token desconocido devuelve NULL'
);

select ok(
  public.get_order((select token from f1_07_orders where key = 'pending_a')) ? 'order_number',
  'get_order devuelve order_number'
);

select ok(
  not (public.get_order((select token from f1_07_orders where key = 'pending_a')) ? 'id'),
  'get_order no expone el id interno del pedido'
);

select ok(
  not (public.get_order((select token from f1_07_orders where key = 'pending_a')) ? 'customer_id'),
  'get_order no expone customer_id'
);

select ok(
  not (public.get_order((select token from f1_07_orders where key = 'pending_a')) ? 'sale_id'),
  'get_order no expone sale_id'
);

select ok(
  not (public.get_order((select token from f1_07_orders where key = 'pending_a')) ? 'idempotency_key'),
  'get_order no expone idempotency_key'
);

select ok(
  not (public.get_order((select token from f1_07_orders where key = 'pending_a')) ? 'public_token'),
  'get_order no repite el public_token'
);

select ok(
  not (public.get_order((select token from f1_07_orders where key = 'pending_a'))->'payment' ? 'proof_path'),
  'get_order no expone la ruta interna del comprobante'
);

select is(
  jsonb_array_length(
    public.get_order((select token from f1_07_orders where key = 'pending_a'))->'items'
  ),
  2,
  'get_order devuelve solo los items del pedido'
);

select ok(
  position(
    'Producto de otro pedido'
    in public.get_order((select token from f1_07_orders where key = 'pending_a'))::text
  ) = 0,
  'get_order no mezcla datos de otro pedido'
);

select is(
  public.get_order((select token from f1_07_orders where key = 'pending_a'))->>'customer_name',
  'F1-07 Pending A',
  'get_order devuelve los datos propios del pedido'
);

select is(
  public.get_order((select token from f1_07_orders where key = 'pending_a'))->>'payment_status',
  'pending',
  'get_order devuelve payment_status'
);

select is(
  public.get_order((select token from f1_07_orders where key = 'pending_a'))->>'can_submit_proof',
  'true',
  'un pedido pendiente puede subir comprobante'
);

select is(
  public.get_order((select token from f1_07_orders where key = 'expired'))->>'is_expired',
  'true',
  'get_order marca el pedido vencido'
);

select is(
  public.get_order((select token from f1_07_orders where key = 'expired'))->>'can_submit_proof',
  'false',
  'un pedido vencido no puede subir comprobante'
);

select is(
  public.get_order((select token from f1_07_orders where key = 'cancelled'))->>'can_submit_proof',
  'false',
  'un pedido cancelado no puede subir comprobante'
);

select is(
  public.get_order((select token from f1_07_orders where key = 'paid'))->>'can_submit_proof',
  'false',
  'un pedido pagado no puede subir comprobante'
);

select is(
  public.get_order((select token from f1_07_orders where key = 'rejected'))->'payment'->>'reject_reason',
  'monto no coincide',
  'get_order muestra el motivo de rechazo al cliente'
);

-- ---------------------------------------------------------------------------
-- create_proof_upload: only pending/rejected, non-expired, non-cancelled
-- ---------------------------------------------------------------------------
select is(
  public.create_proof_upload(gen_random_uuid()),
  null::jsonb,
  'create_proof_upload con token desconocido devuelve NULL'
);

select is(
  public.create_proof_upload((select token from f1_07_orders where key = 'paid')),
  null::jsonb,
  'create_proof_upload rechaza un pedido pagado'
);

select is(
  public.create_proof_upload((select token from f1_07_orders where key = 'expired')),
  null::jsonb,
  'create_proof_upload rechaza un pedido vencido'
);

select is(
  public.create_proof_upload((select token from f1_07_orders where key = 'cancelled')),
  null::jsonb,
  'create_proof_upload rechaza un pedido cancelado'
);

select is(
  public.create_proof_upload((select token from f1_07_orders where key = 'submitted')),
  null::jsonb,
  'create_proof_upload rechaza un pedido con comprobante ya enviado'
);

insert into f1_07_paths (key, path, payload)
select
  'pending_a_old',
  payload->>'path',
  payload
from (
  select public.create_proof_upload(
    (select token from f1_07_orders where key = 'pending_a')
  ) as payload
) s;

select ok(
  (select path from f1_07_paths where key = 'pending_a_old')
    ~ '^orders/[0-9a-f-]{36}/[0-9a-f]{32}$',
  'create_proof_upload emite una ruta con UUID no adivinable'
);

select is(
  (select payload->>'bucket' from f1_07_paths where key = 'pending_a_old'),
  'payment-proofs',
  'create_proof_upload usa el bucket payment-proofs'
);

select ok(
  position(
    (select path from f1_07_paths where key = 'pending_a_old')
    in (select payload->>'upload_endpoint' from f1_07_paths where key = 'pending_a_old')
  ) > 0,
  'create_proof_upload devuelve el endpoint que incluye la ruta'
);

select is(
  (
    select count(*)
    from public.payment_proof_uploads u
    join f1_07_orders o on o.id = u.order_id
    where o.key = 'pending_a' and u.consumed_at is null
  ),
  1::bigint,
  'create_proof_upload registra una sola ruta activa'
);

select is(
  (
    select count(*)
    from public.order_payments p
    join f1_07_orders o on o.id = p.order_id
    where o.key = 'pending_a'
  ),
  0::bigint,
  'create_proof_upload no crea todavia una fila de pago'
);

-- The old path is invalidated by the second call.
insert into f1_07_paths (key, path, payload)
select
  'pending_a',
  payload->>'path',
  payload
from (
  select public.create_proof_upload(
    (select token from f1_07_orders where key = 'pending_a')
  ) as payload
) s;

insert into f1_07_paths (key, path, payload)
select
  'pending_b',
  payload->>'path',
  payload
from (
  select public.create_proof_upload(
    (select token from f1_07_orders where key = 'pending_b')
  ) as payload
) s;

insert into f1_07_paths (key, path, payload)
select
  'rejected',
  payload->>'path',
  payload
from (
  select public.create_proof_upload(
    (select token from f1_07_orders where key = 'rejected')
  ) as payload
) s;

select is(
  (
    select count(*)
    from public.payment_proof_uploads u
    join f1_07_orders o on o.id = u.order_id
    where o.key = 'pending_a' and u.consumed_at is null
  ),
  1::bigint,
  'la segunda emision invalida la ruta anterior'
);

select isnt(
  (select path from f1_07_paths where key = 'pending_a'),
  (select path from f1_07_paths where key = 'pending_a_old'),
  'cada emision genera una ruta distinta'
);

-- ---------------------------------------------------------------------------
-- Storage signing helper: active path only, as anon
-- ---------------------------------------------------------------------------
do $$
declare
  v_path text;
  v_allowed boolean;
begin
  select path into v_path from f1_07_paths where key = 'pending_a';

  set local role anon;
  v_allowed := private.can_upload_payment_proof(v_path);
  reset role;

  insert into f1_07_checks values ('helper_active_path', v_allowed);
end $$;

select ok(
  (select passed from f1_07_checks where key = 'helper_active_path'),
  'la politica de Storage permite la ruta activa'
);

do $$
declare
  v_path text;
  v_allowed boolean;
begin
  select path into v_path from f1_07_paths where key = 'pending_a_old';

  set local role anon;
  v_allowed := private.can_upload_payment_proof(v_path);
  reset role;

  insert into f1_07_checks values ('helper_old_path', not v_allowed);
end $$;

select ok(
  (select passed from f1_07_checks where key = 'helper_old_path'),
  'la politica de Storage rechaza la ruta invalidada'
);

-- ---------------------------------------------------------------------------
-- submit_payment_proof: path must belong to the order and be active
-- ---------------------------------------------------------------------------
select throws_ok(
  format(
    'select public.submit_payment_proof(%L, %L)',
    (select token from f1_07_orders where key = 'pending_a'),
    (select path from f1_07_paths where key = 'pending_b')
  ),
  '22023',
  'proof_path_invalido: la ruta no pertenece a este pedido o expiro',
  'un path de otro pedido es rechazado'
);

select throws_ok(
  format(
    'select public.submit_payment_proof(%L, %L)',
    (select token from f1_07_orders where key = 'pending_b'),
    (select path from f1_07_paths where key = 'pending_a')
  ),
  '22023',
  'proof_path_invalido: la ruta no pertenece a este pedido o expiro',
  'token B no puede usar el path del pedido A'
);

select throws_ok(
  format(
    'select public.submit_payment_proof(%L, %L)',
    gen_random_uuid()::text,
    (select path from f1_07_paths where key = 'pending_a')
  ),
  'P0001',
  'order_not_payable: el pedido no esta disponible para recibir comprobantes',
  'un token desconocido no revela el pedido aunque el path exista'
);

select throws_ok(
  format(
    'select public.submit_payment_proof(%L, %L)',
    (select token from f1_07_orders where key = 'pending_a'),
    'orders/' || (select id from f1_07_orders where key = 'pending_a')::text
      || '/' || repeat('a', 32)
  ),
  '22023',
  'proof_path_invalido: la ruta no pertenece a este pedido o expiro',
  'un path inventado es rechazado'
);

select throws_ok(
  format(
    'select public.submit_payment_proof(%L, %L)',
    (select token from f1_07_orders where key = 'pending_a'),
    (select path from f1_07_paths where key = 'pending_a_old')
  ),
  '22023',
  'proof_path_invalido: la ruta no pertenece a este pedido o expiro',
  'un path invalidado por una nueva emision es rechazado'
);

select throws_ok(
  format(
    'select public.submit_payment_proof(%L, %L)',
    (select token from f1_07_orders where key = 'paid'),
    (select path from f1_07_paths where key = 'pending_a')
  ),
  'P0001',
  'order_not_payable: el pedido no esta disponible para recibir comprobantes',
  'no se puede subir comprobante a un pedido pagado'
);

select throws_ok(
  format(
    'select public.submit_payment_proof(%L, %L)',
    (select token from f1_07_orders where key = 'expired'),
    (select path from f1_07_paths where key = 'pending_a')
  ),
  'P0001',
  'order_not_payable: el pedido no esta disponible para recibir comprobantes',
  'no se puede subir comprobante a un pedido vencido'
);

select throws_ok(
  format(
    'select public.submit_payment_proof(%L, %L)',
    (select token from f1_07_orders where key = 'cancelled'),
    (select path from f1_07_paths where key = 'pending_a')
  ),
  'P0001',
  'order_not_payable: el pedido no esta disponible para recibir comprobantes',
  'no se puede subir comprobante a un pedido cancelado'
);

select throws_ok(
  format(
    'select public.submit_payment_proof(%L, %L)',
    (select token from f1_07_orders where key = 'submitted'),
    (select path from f1_07_paths where key = 'pending_a')
  ),
  'P0001',
  'order_not_payable: el pedido no esta disponible para recibir comprobantes',
  'no se puede volver a subir un comprobante ya enviado'
);

select is(
  public.submit_payment_proof(
    (select token from f1_07_orders where key = 'pending_a'),
    (select path from f1_07_paths where key = 'pending_a')
  )->>'payment_status',
  'proof_submitted',
  'submit_payment_proof devuelve proof_submitted'
);

select is(
  (select payment_status from public.orders where id = (select id from f1_07_orders where key = 'pending_a')),
  'proof_submitted',
  'submit_payment_proof actualiza orders.payment_status'
);

select is(
  (
    select count(*)
    from public.order_payments p
    join f1_07_orders o on o.id = p.order_id
    where o.key = 'pending_a'
  ),
  1::bigint,
  'submit_payment_proof crea una sola fila de pago'
);

select is(
  (
    select p.status
    from public.order_payments p
    join f1_07_orders o on o.id = p.order_id
    where o.key = 'pending_a'
  ),
  'proof_submitted',
  'submit_payment_proof marca el pago como proof_submitted'
);

select is(
  (
    select p.proof_path
    from public.order_payments p
    join f1_07_orders o on o.id = p.order_id
    where o.key = 'pending_a'
  ),
  (select path from f1_07_paths where key = 'pending_a'),
  'submit_payment_proof guarda exactamente el path enviado'
);

select is(
  (
    select p.amount
    from public.order_payments p
    join f1_07_orders o on o.id = p.order_id
    where o.key = 'pending_a'
  ),
  100.00::numeric,
  'submit_payment_proof registra el total del pedido como monto'
);

select isnt(
  (
    select u.consumed_at
    from public.payment_proof_uploads u
    join f1_07_orders o on o.id = u.order_id
    where o.key = 'pending_a' and u.path = (select path from f1_07_paths where key = 'pending_a')
  ),
  null::timestamptz,
  'submit_payment_proof consume la ruta emitida'
);

do $$
declare
  v_path text;
  v_allowed boolean;
begin
  select path into v_path from f1_07_paths where key = 'pending_a';

  set local role anon;
  v_allowed := private.can_upload_payment_proof(v_path);
  reset role;

  insert into f1_07_checks values ('helper_consumed_path', not v_allowed);
end $$;

select ok(
  (select passed from f1_07_checks where key = 'helper_consumed_path'),
  'la politica de Storage rechaza la ruta ya consumida'
);

select throws_ok(
  format(
    'select public.submit_payment_proof(%L, %L)',
    (select token from f1_07_orders where key = 'pending_a'),
    (select path from f1_07_paths where key = 'pending_a')
  ),
  'P0001',
  'order_not_payable: el pedido no esta disponible para recibir comprobantes',
  'un segundo submit del mismo pedido es rechazado'
);

select is(
  public.create_proof_upload((select token from f1_07_orders where key = 'pending_a')),
  null::jsonb,
  'create_proof_upload rechaza el pedido despues del submit'
);

select is(
  public.get_order((select token from f1_07_orders where key = 'pending_a'))->>'can_submit_proof',
  'false',
  'get_order refleja que ya no se puede subir otro comprobante'
);

-- ---------------------------------------------------------------------------
-- Rejected -> proof_submitted updates the existing payment and clears reason
-- ---------------------------------------------------------------------------
select is(
  public.submit_payment_proof(
    (select token from f1_07_orders where key = 'rejected'),
    (select path from f1_07_paths where key = 'rejected')
  )->>'payment_status',
  'proof_submitted',
  'un pedido rechazado puede reenviar comprobante'
);

select is(
  (
    select count(*)
    from public.order_payments p
    join f1_07_orders o on o.id = p.order_id
    where o.key = 'rejected'
  ),
  1::bigint,
  'el reenvio actualiza el pago existente sin duplicarlo'
);

select is(
  (
    select p.reject_reason
    from public.order_payments p
    join f1_07_orders o on o.id = p.order_id
    where o.key = 'rejected'
  ),
  null::text,
  'el reenvio limpia el motivo de rechazo anterior'
);

-- ---------------------------------------------------------------------------
-- Grants and RLS surface
-- ---------------------------------------------------------------------------
select is(
  has_function_privilege('anon', 'public.get_order(uuid)', 'execute'),
  true,
  'anon puede ejecutar get_order'
);

select is(
  has_function_privilege('anon', 'public.create_proof_upload(uuid)', 'execute'),
  true,
  'anon puede ejecutar create_proof_upload'
);

select is(
  has_function_privilege('anon', 'public.submit_payment_proof(uuid, text)', 'execute'),
  true,
  'anon puede ejecutar submit_payment_proof'
);

select is(
  has_function_privilege('anon', 'private.can_upload_payment_proof(text)', 'execute'),
  true,
  'anon puede ejecutar el helper que usa la politica de Storage'
);

select is(
  has_table_privilege('anon', 'public.orders', 'select'),
  false,
  'anon no tiene acceso directo a orders'
);

select is(
  has_table_privilege('anon', 'public.order_payments', 'select'),
  false,
  'anon no tiene acceso directo a order_payments'
);

select is(
  has_table_privilege('anon', 'public.payment_proof_uploads', 'select'),
  false,
  'anon no tiene acceso directo a payment_proof_uploads'
);

select is(
  (
    select count(*)
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'anon_sign_payment_proofs'
  ),
  1::bigint,
  'existe la politica de firma de uploads para anon'
);

do $$
declare
  v_token uuid;
  v_result jsonb;
begin
  select token into v_token from f1_07_orders where key = 'pending_b';

  set local role anon;
  v_result := public.get_order(v_token);
  reset role;

  insert into f1_07_checks values ('anon_get_order', v_result ? 'order_number');
end $$;

select ok(
  (select passed from f1_07_checks where key = 'anon_get_order'),
  'anon puede consultar un pedido con get_order'
);

select * from finish();
rollback;
