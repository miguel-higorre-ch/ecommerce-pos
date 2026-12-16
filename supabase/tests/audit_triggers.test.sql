-- Audit triggers acceptance tests for profiles, storefront_settings, products,
-- sales, cash_sessions, purchase_orders, and inventory_movements.
-- Run with: npx supabase test db supabase/tests/audit_triggers.test.sql
begin;

create extension if not exists pgtap with schema extensions;

select plan(17);

-- ---------------------------------------------------------------------------
-- Security: helper function is not callable by client roles
-- ---------------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.write_audit_log(text, text, text, jsonb, jsonb, jsonb)', 'EXECUTE'),
  'anon cannot call write_audit_log'
);
select ok(
  not has_function_privilege('authenticated', 'public.write_audit_log(text, text, text, jsonb, jsonb, jsonb)', 'EXECUTE'),
  'authenticated cannot call write_audit_log'
);

-- ---------------------------------------------------------------------------
-- 1. profiles (create, meaningful update, ignore last_login-only update)
-- ---------------------------------------------------------------------------
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values (
  'a1000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'audit-test@example.com',
  'x',
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Audit User"}'::jsonb,
  now(),
  now()
);

select ok(
  exists (
    select 1 from public.audit_logs
    where entity_type = 'profiles'
      and entity_id = 'a1000000-0000-4000-8000-000000000001'
      and action = 'PROFILE_CREATED'
  ),
  'profiles insert writes PROFILE_CREATED'
);

update public.profiles
set role = 'ADMIN'
where id = 'a1000000-0000-4000-8000-000000000001';

select ok(
  exists (
    select 1 from public.audit_logs
    where entity_type = 'profiles'
      and entity_id = 'a1000000-0000-4000-8000-000000000001'
      and action = 'PROFILE_UPDATED'
      and before_data->>'role' = 'CASHIER'
      and after_data->>'role' = 'ADMIN'
  ),
  'profiles role change writes PROFILE_UPDATED with before/after role'
);

update public.profiles
set last_login = now()
where id = 'a1000000-0000-4000-8000-000000000001';

select is(
  (
    select count(*)::int from public.audit_logs
    where entity_type = 'profiles'
      and entity_id = 'a1000000-0000-4000-8000-000000000001'
      and action = 'PROFILE_UPDATED'
  ),
  1,
  'profiles last_login-only update does not add duplicate audit rows'
);

-- Simulate authenticated actor for subsequent operations
select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

-- ---------------------------------------------------------------------------
-- 2. storefront_settings
-- ---------------------------------------------------------------------------
insert into public.storefront_settings (key, value)
values ('audit_test_key', '"v1"'::jsonb);

select ok(
  exists (
    select 1 from public.audit_logs
    where entity_type = 'storefront_settings'
      and entity_id = 'audit_test_key'
      and action = 'STOREFRONT_SETTING_CREATED'
      and actor_id = 'a1000000-0000-4000-8000-000000000001'
  ),
  'storefront_settings insert writes STOREFRONT_SETTING_CREATED'
);

update public.storefront_settings
set value = '"v2"'::jsonb
where key = 'audit_test_key';

select ok(
  exists (
    select 1 from public.audit_logs
    where entity_type = 'storefront_settings'
      and entity_id = 'audit_test_key'
      and action = 'STOREFRONT_SETTING_UPDATED'
      and before_data->>'value' = 'v1'
      and after_data->>'value' = 'v2'
  ),
  'storefront_settings value change writes STOREFRONT_SETTING_UPDATED'
);

-- ---------------------------------------------------------------------------
-- 3. products & 7. inventory_movements
-- ---------------------------------------------------------------------------
insert into public.units_of_measure (id, name, abbreviation, allows_fraction)
values ('a1000000-0000-4000-8000-000000000010', 'Audit Unit', 'AU', false);

insert into public.products (id, sku, name, unit_id, cost_price, sale_price, minimum_stock)
values (
  'a1000000-0000-4000-8000-000000000020',
  'AUD-001',
  'Martillo Audit',
  'a1000000-0000-4000-8000-000000000010',
  10,
  20,
  1
);

select ok(
  exists (
    select 1 from public.audit_logs
    where entity_type = 'products'
      and entity_id = 'a1000000-0000-4000-8000-000000000020'
      and action = 'PRODUCT_CREATED'
  ),
  'products insert writes PRODUCT_CREATED'
);

update public.products
set sale_price = 25
where id = 'a1000000-0000-4000-8000-000000000020';

select ok(
  exists (
    select 1 from public.audit_logs
    where entity_type = 'products'
      and entity_id = 'a1000000-0000-4000-8000-000000000020'
      and action = 'PRODUCT_PRICE_UPDATED'
  ),
  'products price change writes PRODUCT_PRICE_UPDATED'
);

update public.products
set name = 'Martillo Audit Pro'
where id = 'a1000000-0000-4000-8000-000000000020';

select ok(
  exists (
    select 1 from public.audit_logs
    where entity_type = 'products'
      and entity_id = 'a1000000-0000-4000-8000-000000000020'
      and action = 'PRODUCT_UPDATED'
  ),
  'products metadata change writes PRODUCT_UPDATED'
);

insert into public.inventory_movements (
  id, product_id, movement_type, quantity_delta, balance_before, balance_after, reason
)
values (
  'a1000000-0000-4000-8000-000000000030',
  'a1000000-0000-4000-8000-000000000020',
  'ADJUSTMENT',
  5,
  0,
  0,
  'Conteo inicial'
);

select ok(
  exists (
    select 1 from public.audit_logs
    where entity_type = 'inventory_movements'
      and entity_id = 'a1000000-0000-4000-8000-000000000030'
      and action = 'INVENTORY_ADJUSTMENT'
  ),
  'inventory_movements insert writes INVENTORY_ADJUSTMENT'
);

-- ---------------------------------------------------------------------------
-- 4. sales & 5. cash_sessions
-- ---------------------------------------------------------------------------
insert into public.cash_registers (id, name)
values ('a1000000-0000-4000-8000-000000000040', 'Caja Audit');

insert into public.cash_sessions (id, register_id, opened_by, opening_float)
values (
  'a1000000-0000-4000-8000-000000000041',
  'a1000000-0000-4000-8000-000000000040',
  'a1000000-0000-4000-8000-000000000001',
  100
);

select ok(
  exists (
    select 1 from public.audit_logs
    where entity_type = 'cash_sessions'
      and entity_id = 'a1000000-0000-4000-8000-000000000041'
      and action = 'CASH_SESSION_OPENED'
  ),
  'cash_sessions insert writes CASH_SESSION_OPENED'
);

update public.cash_sessions
set status = 'CLOSED', closed_at = now(), closed_by = 'a1000000-0000-4000-8000-000000000001', counted_cash = 100, expected_cash = 100, variance = 0
where id = 'a1000000-0000-4000-8000-000000000041';

select ok(
  exists (
    select 1 from public.audit_logs
    where entity_type = 'cash_sessions'
      and entity_id = 'a1000000-0000-4000-8000-000000000041'
      and action = 'CASH_SESSION_CLOSED'
  ),
  'cash_sessions close writes CASH_SESSION_CLOSED'
);

insert into public.sales (
  id, receipt_number, subtotal, discount_total, total, paid_total, change_total, cashier_id, idempotency_key
)
values (
  'a1000000-0000-4000-8000-000000000050',
  'REC-AUDIT-01',
  25,
  0,
  25,
  25,
  0,
  'a1000000-0000-4000-8000-000000000001',
  'audit-sale-key-1'
);

select ok(
  exists (
    select 1 from public.audit_logs
    where entity_type = 'sales'
      and entity_id = 'a1000000-0000-4000-8000-000000000050'
      and action = 'SALE_CREATED'
  ),
  'sales insert writes SALE_CREATED'
);

update public.sales
set status = 'VOIDED', voided_at = now(), voided_by = 'a1000000-0000-4000-8000-000000000001', void_reason = 'Error'
where id = 'a1000000-0000-4000-8000-000000000050';

select ok(
  exists (
    select 1 from public.audit_logs
    where entity_type = 'sales'
      and entity_id = 'a1000000-0000-4000-8000-000000000050'
      and action = 'SALE_VOIDED'
  ),
  'sales void writes SALE_VOIDED'
);

-- ---------------------------------------------------------------------------
-- 6. purchase_orders
-- ---------------------------------------------------------------------------
insert into public.suppliers (id, name)
values ('a1000000-0000-4000-8000-000000000060', 'Proveedor Audit');

insert into public.purchase_orders (id, order_number, supplier_id, created_by)
values (
  'a1000000-0000-4000-8000-000000000061',
  'PO-AUDIT-01',
  'a1000000-0000-4000-8000-000000000060',
  'a1000000-0000-4000-8000-000000000001'
);

select ok(
  exists (
    select 1 from public.audit_logs
    where entity_type = 'purchase_orders'
      and entity_id = 'a1000000-0000-4000-8000-000000000061'
      and action = 'PURCHASE_ORDER_CREATED'
  ),
  'purchase_orders insert writes PURCHASE_ORDER_CREATED'
);

update public.purchase_orders
set status = 'SUBMITTED', submitted_at = now()
where id = 'a1000000-0000-4000-8000-000000000061';

select ok(
  exists (
    select 1 from public.audit_logs
    where entity_type = 'purchase_orders'
      and entity_id = 'a1000000-0000-4000-8000-000000000061'
      and action = 'PURCHASE_ORDER_SUBMITTED'
  ),
  'purchase_orders submit writes PURCHASE_ORDER_SUBMITTED'
);

select * from finish();
rollback;
