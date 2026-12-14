-- Seed data for local development.
--
-- Auth users must be created through Supabase Auth (Studio, CLI, or the app).
-- The `on_auth_user_created` trigger inserts a matching row in public.profiles
-- with the default CASHIER role.
--
-- Promote the first administrator locally after creating the user:
--
--   update public.profiles set role = 'ADMIN' where email = 'owner@example.com';
--
-- The data below is idempotent so `supabase db reset` can run repeatedly.

-- ---------------------------------------------------------------------------
-- Local demo accounts (LOCAL DEVELOPMENT ONLY).
--
--   owner@example.com    / password123  -> ADMIN
--   cashier@example.com  / password123  -> CASHIER
--
-- Inserted directly into auth.users so password login works right after
-- `supabase db reset`. The same credentials are the Playwright defaults in
-- `e2e/support/accounts.ts`. Never reuse these accounts outside local dev.
-- ---------------------------------------------------------------------------
insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  confirmation_token,
  recovery_token,
  email_change,
  email_change_token_new,
  email_change_token_current,
  phone_change,
  phone_change_token,
  reauthentication_token,
  created_at,
  updated_at
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    'd0000000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'owner@example.com',
    extensions.crypt('password123', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Owner Demo"}'::jsonb,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'd0000000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'cashier@example.com',
    extensions.crypt('password123', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Cajero Demo"}'::jsonb,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    now(),
    now()
  )
on conflict (id) do update
set
  encrypted_password = excluded.encrypted_password,
  email_confirmed_at = excluded.email_confirmed_at,
  raw_app_meta_data = excluded.raw_app_meta_data,
  raw_user_meta_data = excluded.raw_user_meta_data,
  confirmation_token = excluded.confirmation_token,
  recovery_token = excluded.recovery_token,
  email_change = excluded.email_change,
  email_change_token_new = excluded.email_change_token_new,
  email_change_token_current = excluded.email_change_token_current,
  phone_change = excluded.phone_change,
  phone_change_token = excluded.phone_change_token,
  reauthentication_token = excluded.reauthentication_token,
  updated_at = now();

insert into auth.identities (
  provider_id,
  user_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
values
  (
    'd0000000-0000-4000-8000-000000000001',
    'd0000000-0000-4000-8000-000000000001',
    '{"sub":"d0000000-0000-4000-8000-000000000001","email":"owner@example.com","email_verified":true,"phone_verified":false}'::jsonb,
    'email',
    now(),
    now(),
    now()
  ),
  (
    'd0000000-0000-4000-8000-000000000002',
    'd0000000-0000-4000-8000-000000000002',
    '{"sub":"d0000000-0000-4000-8000-000000000002","email":"cashier@example.com","email_verified":true,"phone_verified":false}'::jsonb,
    'email',
    now(),
    now(),
    now()
  )
on conflict (provider_id, provider) do nothing;

update public.profiles
set role = 'ADMIN', full_name = 'Owner Demo', is_active = true
where id = 'd0000000-0000-4000-8000-000000000001';

update public.profiles
set role = 'CASHIER', full_name = 'Cajero Demo', is_active = true
where id = 'd0000000-0000-4000-8000-000000000002';

insert into public.categories (name)
values
  ('Herramientas'),
  ('Plomería'),
  ('Eléctrico'),
  ('Pintura'),
  ('Tornillería'),
  ('Jardín'),
  ('Seguridad'),
  ('Adhesivos')
on conflict (name) do nothing;

insert into public.brands (name)
values
  ('Truper'),
  ('Urrea'),
  ('Pretul'),
  ('Hermex'),
  ('Foset'),
  ('Philips'),
  ('Comex'),
  ('3M')
on conflict (name) do nothing;

insert into public.units_of_measure (name, abbreviation, allows_fraction)
values
  ('Pieza', 'PZA', false),
  ('Caja', 'CJA', false),
  ('Metro', 'M', true),
  ('Kilogramo', 'KG', true),
  ('Litro', 'L', true),
  ('Galón', 'GAL', true),
  ('Rollo', 'ROLLO', false),
  ('Bolsa', 'BOLSA', false)
on conflict (name) do nothing;

insert into public.products (
  sku,
  barcode,
  name,
  description,
  category_id,
  brand_id,
  unit_id,
  cost_price,
  sale_price,
  minimum_stock,
  is_active,
  is_published
)
values
  (
    'HER-001',
    '7501206601011',
    'Martillo de uña 16 oz',
    'Mango de fibra de vidrio, cabeza de acero forjado.',
    (select id from public.categories where name = 'Herramientas'),
    (select id from public.brands where name = 'Truper'),
    (select id from public.units_of_measure where name = 'Pieza'),
    145.00,
    219.00,
    3,
    true,
    true
  ),
  (
    'HER-002',
    '7501206601028',
    'Cinta métrica 5 m',
    'Cinta retráctil con freno y clip.',
    (select id from public.categories where name = 'Herramientas'),
    (select id from public.brands where name = 'Truper'),
    (select id from public.units_of_measure where name = 'Pieza'),
    89.00,
    139.00,
    5,
    true,
    true
  ),
  (
    'PLO-001',
    '7501234502017',
    'Tubo PVC sanitario 1/2" x 3 m',
    'Tubo para instalación hidráulica sanitaria.',
    (select id from public.categories where name = 'Plomería'),
    (select id from public.brands where name = 'Foset'),
    (select id from public.units_of_measure where name = 'Pieza'),
    42.00,
    69.00,
    10,
    true,
    true
  ),
  (
    'ELE-001',
    '7501653403019',
    'Foco LED A19 9 W luz blanca',
    'Foco LED de bajo consumo, base E27.',
    (select id from public.categories where name = 'Eléctrico'),
    (select id from public.brands where name = 'Philips'),
    (select id from public.units_of_measure where name = 'Pieza'),
    38.00,
    65.00,
    12,
    true,
    true
  ),
  (
    'PIN-001',
    '7501506604010',
    'Pintura acrílica blanca 1 galón',
    'Pintura vinil-acrílica para interiores.',
    (select id from public.categories where name = 'Pintura'),
    (select id from public.brands where name = 'Comex'),
    (select id from public.units_of_measure where name = 'Galón'),
    420.00,
    599.00,
    2,
    true,
    true
  ),
  (
    'TOR-001',
    '7501006605012',
    'Tornillo pija 1" (caja 100 pzas)',
    'Tornillo punta broca con cabeza hexagonal.',
    (select id from public.categories where name = 'Tornillería'),
    (select id from public.brands where name = 'Hermex'),
    (select id from public.units_of_measure where name = 'Caja'),
    55.00,
    89.00,
    4,
    true,
    true
  )
on conflict (sku) do update
set is_published = true;

insert into public.suppliers (name, contact_name, phone, email, address, tax_id, notes)
values
  (
    'Distribuidora Andina',
    'María Quispe',
    '700-12345',
    'ventas@distribuidoraandina.bo',
    'Av. América 123, Cochabamba',
    '1023456789',
    'Proveedor principal de herramientas y plomería.'
  ),
  (
    'Ferretería Central',
    'Carlos Mamani',
    '711-98765',
    'compras@ferreteriacentral.bo',
    'Calle Sucre 456, Cochabamba',
    '9876543210',
    'Proveedor de material eléctrico y tornillería.'
  )
on conflict (name) do nothing;

insert into public.cash_registers (name)
values ('Caja principal')
on conflict (name) do nothing;

insert into public.inventory_movements (
  product_id,
  movement_type,
  quantity_delta,
  balance_before,
  balance_after,
  reason,
  unit_cost
)
select p.id, 'OPENING', v.quantity, 0, 0, 'Carga inicial', p.cost_price
from (
  values
    ('HER-001', 2::numeric),
    ('HER-002', 10::numeric),
    ('PLO-001', 30::numeric),
    ('ELE-001', 5::numeric),
    ('PIN-001', 4::numeric),
    ('TOR-001', 1::numeric)
) as v(sku, quantity)
join public.products p on p.sku = v.sku
where not exists (
  select 1 from public.inventory_movements m where m.product_id = p.id
);
