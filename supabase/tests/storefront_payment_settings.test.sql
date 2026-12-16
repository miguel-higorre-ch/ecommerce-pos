-- Payment settings administration permissions and public QR asset bucket.
-- Run with: npx supabase test db supabase/tests/storefront_payment_settings.test.sql
begin;

create extension if not exists pgtap with schema extensions;

select plan(18);

-- ---------------------------------------------------------------------------
-- Fixtures (all rolled back at the end)
-- ---------------------------------------------------------------------------
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  (
    '5f000000-0000-4000-8000-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'payment-admin@example.com',
    'x',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Payment Admin"}'::jsonb,
    now(),
    now()
  ),
  (
    '5f000000-0000-4000-8000-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'payment-cashier@example.com',
    'x',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Payment Cashier"}'::jsonb,
    now(),
    now()
  );

update public.profiles set role = 'ADMIN'
where id = '5f000000-0000-4000-8000-000000000001';
update public.profiles set role = 'CASHIER'
where id = '5f000000-0000-4000-8000-000000000002';

-- ---------------------------------------------------------------------------
-- 1-6: table privileges for storefront_settings
-- ---------------------------------------------------------------------------
select ok(
  has_table_privilege('authenticated', 'public.storefront_settings', 'SELECT'),
  'authenticated staff can read storefront_settings'
);
select ok(
  has_table_privilege('authenticated', 'public.storefront_settings', 'INSERT'),
  'authenticated can insert storefront_settings rows subject to RLS'
);
select ok(
  has_table_privilege('authenticated', 'public.storefront_settings', 'UPDATE'),
  'authenticated can update storefront_settings rows subject to RLS'
);
select ok(
  not has_table_privilege('authenticated', 'public.storefront_settings', 'DELETE'),
  'authenticated is not granted DELETE on storefront_settings'
);
select ok(
  not has_table_privilege('anon', 'public.storefront_settings', 'SELECT'),
  'anon still cannot read storefront_settings directly'
);
select ok(
  not (
    has_table_privilege('anon', 'public.storefront_settings', 'INSERT')
    or has_table_privilege('anon', 'public.storefront_settings', 'UPDATE')
    or has_table_privilege('anon', 'public.storefront_settings', 'DELETE')
  ),
  'anon still cannot write storefront_settings'
);

-- ---------------------------------------------------------------------------
-- 7-11: public storefront-assets bucket and its ADMIN-only policy
-- ---------------------------------------------------------------------------
select ok(
  exists (
    select 1
    from storage.buckets
    where id = 'storefront-assets'
      and public = true
  ),
  'the storefront-assets bucket exists and is public'
);

select is(
  (
    select file_size_limit
    from storage.buckets
    where id = 'storefront-assets'
  ),
  2097152::bigint,
  'the storefront-assets bucket limits files to 2 MB'
);

select is(
  (
    select allowed_mime_types
    from storage.buckets
    where id = 'storefront-assets'
  ),
  array['image/jpeg', 'image/png', 'image/webp']::text[],
  'the storefront-assets bucket accepts JPEG, PNG and WebP'
);

select ok(
  exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'admin_manage_storefront_assets'
      and 'authenticated' = any (roles)
  ),
  'ADMIN policy exists on storage.objects for storefront-assets'
);

select is(
  (
    select cmd
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'admin_manage_storefront_assets'
  ),
  'ALL',
  'the storefront-assets policy covers read and write commands'
);

-- ---------------------------------------------------------------------------
-- 12-13: ADMIN can write storefront_settings through RLS
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"5f000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

set local role authenticated;

update public.storefront_settings
set value = '["manual_qr", "manual_transfer"]'::jsonb
where key = 'payment_methods_enabled';

insert into public.storefront_settings (key, value)
values ('test_payment_key', '"ok"'::jsonb);

reset role;

select is(
  (
    select value
    from public.storefront_settings
    where key = 'payment_methods_enabled'
  ),
  '["manual_qr", "manual_transfer"]'::jsonb,
  'ADMIN can update payment_methods_enabled'
);

select is(
  (
    select value
    from public.storefront_settings
    where key = 'test_payment_key'
  ),
  '"ok"'::jsonb,
  'ADMIN can insert a new storefront setting'
);

-- ---------------------------------------------------------------------------
-- 14-15: CASHIER can read settings but cannot write them
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"5f000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

set local role authenticated;

select is(
  (
    select value
    from public.storefront_settings
    where key = 'pickup_address'
  ),
  '"Av. Principal #123, Zona Central, La Paz, Bolivia"'::jsonb,
  'CASHIER can still read storefront settings'
);

with updated as (
  update public.storefront_settings
  set value = '"Hacked"'::jsonb
  where key = 'pickup_address'
  returning 1
)
select is(
  (select count(*) from updated),
  0::bigint,
  'CASHIER cannot update storefront settings'
);

reset role;

-- ---------------------------------------------------------------------------
-- 16-18: Storage policy enforces ADMIN-only uploads
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"5f000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

set local role authenticated;

insert into storage.objects (bucket_id, name, owner)
values (
  'storefront-assets',
  'payment-qr/test-admin.png',
  '5f000000-0000-4000-8000-000000000001'
);

reset role;

select is(
  (
    select count(*)::int
    from storage.objects
    where bucket_id = 'storefront-assets'
      and name = 'payment-qr/test-admin.png'
  ),
  1,
  'ADMIN can upload an object to storefront-assets'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"5f000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

set local role authenticated;

select throws_ok(
  $$
  insert into storage.objects (bucket_id, name, owner)
  values (
    'storefront-assets',
    'payment-qr/test-cashier.png',
    '5f000000-0000-4000-8000-000000000002'
  )
  $$,
  '42501',
  null,
  'CASHIER cannot upload an object to storefront-assets'
);

reset role;

set local role anon;

select throws_ok(
  $$
  insert into storage.objects (bucket_id, name)
  values ('storefront-assets', 'payment-qr/test-anon.png')
  $$,
  '42501',
  null,
  'anon cannot upload an object to storefront-assets'
);

reset role;

select * from finish();
rollback;
