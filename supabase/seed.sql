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
  ('Bolsa', 'BOLSA', false),
  ('Par', 'PAR', false)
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
  is_published,
  image_blob_url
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
    true,
    'https://via.placeholder.com/400x400/2d3748/ffffff?text=HER-001%20Martillo%2016oz'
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
    true,
    'https://via.placeholder.com/400x400/2d3748/ffffff?text=HER-002%20Cinta%205m'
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
    true,
    'https://via.placeholder.com/400x400/1a3c5e/ffffff?text=PLO-001%20Tubo%20PVC%201/2'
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
    true,
    'https://via.placeholder.com/400x400/f6ad55/ffffff?text=ELE-001%20Foco%20LED%209W'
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
    true,
    'https://via.placeholder.com/400x400/e53e3e/ffffff?text=PIN-001%20Pintura%201gal'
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
    true,
    'https://via.placeholder.com/400x400/38a169/ffffff?text=TOR-001%20Tornillo%201"'
  ),
  -- Herramientas adicionales
  (
    'HER-003',
    '7501206601035',
    'Destornillador Phillips #2 x 6"',
    'Mango ergonómico antideslizante, punta magnética.',
    (select id from public.categories where name = 'Herramientas'),
    (select id from public.brands where name = 'Truper'),
    (select id from public.units_of_measure where name = 'Pieza'),
    42.00,
    69.00,
    8,
    true,
    true,
    'https://via.placeholder.com/400x400/2d3748/ffffff?text=HER-003%20Destornillador%20Ph%232'
  ),
  (
    'HER-004',
    '7501206601042',
    'Llave ajustable 10"',
    'Acero al cromo vanadio, apertura 0-29 mm.',
    (select id from public.categories where name = 'Herramientas'),
    (select id from public.brands where name = 'Urrea'),
    (select id from public.units_of_measure where name = 'Pieza'),
    125.00,
    189.00,
    4,
    true,
    true,
    'https://via.placeholder.com/400x400/2d3748/ffffff?text=HER-004%20Llave%20Ajustable%2010'
  ),
  (
    'HER-005',
    '7501206601059',
    'Alicate universal 8"',
    'Corte lateral, mango bimaterial, acabado niquelado.',
    (select id from public.categories where name = 'Herramientas'),
    (select id from public.brands where name = 'Pretul'),
    (select id from public.units_of_measure where name = 'Pieza'),
    78.00,
    119.00,
    6,
    true,
    true,
    'https://via.placeholder.com/400x400/2d3748/ffffff?text=HER-005%20Alicate%20Universal%208'
  ),
  (
    'HER-006',
    '7501206601066',
    'Nivel de burbuja 40 cm',
    '3 burbujas (horizontal, vertical, 45°), cuerpo de aluminio.',
    (select id from public.categories where name = 'Herramientas'),
    (select id from public.brands where name = 'Truper'),
    (select id from public.units_of_measure where name = 'Pieza'),
    95.00,
    149.00,
    5,
    true,
    true,
    'https://via.placeholder.com/400x400/2d3748/ffffff?text=HER-006%20Nivel%20Burbuja%2040cm'
  ),
  (
    'HER-007',
    '7501206601073',
    'Sierra manual 20" 7 TPI',
    'Hoja de acero templado, mango ergonómico.',
    (select id from public.categories where name = 'Herramientas'),
    (select id from public.brands where name = 'Pretul'),
    (select id from public.units_of_measure where name = 'Pieza'),
    135.00,
    209.00,
    3,
    true,
    true,
    'https://via.placeholder.com/400x400/2d3748/ffffff?text=HER-007%20Sierra%20Manual%2020'
  ),
  -- Plomería adicional
  (
    'PLO-002',
    '7501234502024',
    'Codo PVC 1/2" 90°',
    'Conexión para tubo sanitario, soldable.',
    (select id from public.categories where name = 'Plomería'),
    (select id from public.brands where name = 'Foset'),
    (select id from public.units_of_measure where name = 'Pieza'),
    8.50,
    15.00,
    25,
    true,
    true,
    'https://via.placeholder.com/400x400/1a3c5e/ffffff?text=PLO-002%20Codo%20PVC%201/2'
  ),
  (
    'PLO-003',
    '7501234502031',
    'Tee PVC 1/2"',
    'Derivación en T para tubo sanitario.',
    (select id from public.categories where name = 'Plomería'),
    (select id from public.brands where name = 'Foset'),
    (select id from public.units_of_measure where name = 'Pieza'),
    12.00,
    22.00,
    20,
    true,
    true,
    'https://via.placeholder.com/400x400/1a3c5e/ffffff?text=PLO-003%20Tee%20PVC%201/2'
  ),
  (
    'PLO-004',
    '7501234502048',
    'Llave para grifo 1/2"',
    'Llave de paso angular, acabado cromado.',
    (select id from public.categories where name = 'Plomería'),
    (select id from public.brands where name = 'Hermex'),
    (select id from public.units_of_measure where name = 'Pieza'),
    85.00,
    139.00,
    6,
    true,
    true,
    'https://via.placeholder.com/400x400/1a3c5e/ffffff?text=PLO-004%20Llave%20Grifo%201/2'
  ),
  (
    'PLO-005',
    '7501234502055',
    'Cinta teflón 1/2" x 10 m',
    'Sellador para roscas, PTFE virgen.',
    (select id from public.categories where name = 'Plomería'),
    (select id from public.brands where name = 'Truper'),
    (select id from public.units_of_measure where name = 'Pieza'),
    18.00,
    32.00,
    30,
    true,
    true,
    'https://via.placeholder.com/400x400/1a3c5e/ffffff?text=PLO-005%20Cinta%20Teflon%2010m'
  ),
  (
    'PLO-006',
    '7501234502062',
    'Desagüe de piso 4" acero inox',
    'Rejilla cuadrada, trampa de olor incluida.',
    (select id from public.categories where name = 'Plomería'),
    (select id from public.brands where name = 'Foset'),
    (select id from public.units_of_measure where name = 'Pieza'),
    145.00,
    229.00,
    4,
    true,
    true,
    'https://via.placeholder.com/400x400/1a3c5e/ffffff?text=PLO-006%20Desague%20Piso%204'
  ),
  -- Eléctrico adicional
  (
    'ELE-002',
    '7501653403026',
    'Interruptor sencillo 10A',
    'Interruptor de luz tipo palanca, blanco.',
    (select id from public.categories where name = 'Eléctrico'),
    (select id from public.brands where name = 'Philips'),
    (select id from public.units_of_measure where name = 'Pieza'),
    22.00,
    39.00,
    20,
    true,
    true,
    'https://via.placeholder.com/400x400/f6ad55/ffffff?text=ELE-002%20Interruptor%2010A'
  ),
  (
    'ELE-003',
    '7501653403033',
    'Contacto doble 10A/125V',
    'Tomacorriente polarizado con tierra, blanco.',
    (select id from public.categories where name = 'Eléctrico'),
    (select id from public.brands where name = 'Philips'),
    (select id from public.units_of_measure where name = 'Pieza'),
    28.00,
    49.00,
    18,
    true,
    true,
    'https://via.placeholder.com/400x400/f6ad55/ffffff?text=ELE-003%20Contacto%20Doble%2010A'
  ),
  (
    'ELE-004',
    '7501653403040',
    'Cable THHW 12 AWG negro (metro)',
    'Conductor de cobre, aislamiento termoplástico.',
    (select id from public.categories where name = 'Eléctrico'),
    (select id from public.brands where name = '3M'),
    (select id from public.units_of_measure where name = 'Metro'),
    14.50,
    24.00,
    50,
    true,
    true,
    'https://via.placeholder.com/400x400/f6ad55/ffffff?text=ELE-004%20Cable%20THHW%2012AWG'
  ),
  (
    'ELE-005',
    '7501653403057',
    'Cinta aisladora negra 19mm x 20m',
    'Aislamiento eléctrico, retardante a la flama.',
    (select id from public.categories where name = 'Eléctrico'),
    (select id from public.brands where name = '3M'),
    (select id from public.units_of_measure where name = 'Rollo'),
    35.00,
    59.00,
    15,
    true,
    true,
    'https://via.placeholder.com/400x400/f6ad55/ffffff?text=ELE-005%20Cinta%20Aisladora%2019mm'
  ),
  (
    'ELE-006',
    '7501653403064',
    'Caja de registro 4x2"',
    'Caja octagonal para montaje en plafón.',
    (select id from public.categories where name = 'Eléctrico'),
    (select id from public.brands where name = 'Hermex'),
    (select id from public.units_of_measure where name = 'Pieza'),
    42.00,
    69.00,
    10,
    true,
    true,
    'https://via.placeholder.com/400x400/f6ad55/ffffff?text=ELE-006%20Caja%20Registro%204x2'
  ),
  -- Pintura adicional
  (
    'PIN-002',
    '7501506604027',
    'Pintura esmalte rojo 1/4 galón',
    'Esmalte sintético brillante para metal y madera.',
    (select id from public.categories where name = 'Pintura'),
    (select id from public.brands where name = 'Comex'),
    (select id from public.units_of_measure where name = 'Galón'),
    125.00,
    189.00,
    5,
    true,
    true,
    'https://via.placeholder.com/400x400/e53e3e/ffffff?text=PIN-002%20Esmalte%20Rojo%201/4gal'
  ),
  (
    'PIN-003',
    '7501506604034',
    'Rodillo de lana 9"',
    'Para pintura acrílica y esmalte, mango plástico.',
    (select id from public.categories where name = 'Pintura'),
    (select id from public.brands where name = 'Pretul'),
    (select id from public.units_of_measure where name = 'Pieza'),
    48.00,
    79.00,
    10,
    true,
    true,
    'https://via.placeholder.com/400x400/e53e3e/ffffff?text=PIN-003%20Rodillo%20Lana%209'
  ),
  (
    'PIN-004',
    '7501506604041',
    'Brocha plana 2"',
    'Cerdas sintéticas, mango de madera.',
    (select id from public.categories where name = 'Pintura'),
    (select id from public.brands where name = 'Pretul'),
    (select id from public.units_of_measure where name = 'Pieza'),
    32.00,
    55.00,
    12,
    true,
    true,
    'https://via.placeholder.com/400x400/e53e3e/ffffff?text=PIN-004%20Brocha%20Plana%202'
  ),
  (
    'PIN-005',
    '7501506604058',
    'Sellador acrílico blanco 300 ml',
    'Para juntas y grietas, pintable.',
    (select id from public.categories where name = 'Pintura'),
    (select id from public.brands where name = 'Comex'),
    (select id from public.units_of_measure where name = 'Pieza'),
    65.00,
    99.00,
    8,
    true,
    true,
    'https://via.placeholder.com/400x400/e53e3e/ffffff?text=PIN-005%20Sellador%20Acrilico%20300ml'
  ),
  -- Tornillería adicional
  (
    'TOR-002',
    '7501006605029',
    'Tornillo para madera 1-1/2" (caja 100 pzas)',
    'Rosca completa, cabeza plana Phillips.',
    (select id from public.categories where name = 'Tornillería'),
    (select id from public.brands where name = 'Hermex'),
    (select id from public.units_of_measure where name = 'Caja'),
    48.00,
    79.00,
    6,
    true,
    true,
    'https://via.placeholder.com/400x400/38a169/ffffff?text=TOR-002%20Tornillo%20Madera%201-1/2'
  ),
  (
    'TOR-003',
    '7501006605036',
    'Taquiche plástico 6mm (caja 100 pzas)',
    'Para concreto y block, con tornillo.',
    (select id from public.categories where name = 'Tornillería'),
    (select id from public.brands where name = 'Hermex'),
    (select id from public.units_of_measure where name = 'Caja'),
    65.00,
    109.00,
    5,
    true,
    true,
    'https://via.placeholder.com/400x400/38a169/ffffff?text=TOR-003%20Taquiche%20Plastico%206mm'
  ),
  (
    'TOR-004',
    '7501006605043',
    'Tornillo autoperforante 1/2" (caja 500 pzas)',
    'Punta broca, cabeza hexagonal, zincado.',
    (select id from public.categories where name = 'Tornillería'),
    (select id from public.brands where name = 'Hermex'),
    (select id from public.units_of_measure where name = 'Caja'),
    185.00,
    289.00,
    3,
    true,
    true,
    'https://via.placeholder.com/400x400/38a169/ffffff?text=TOR-004%20Autoperforante%201/2'
  ),
  (
    'TOR-005',
    '7501006605050',
    'Arandela plana 1/4" (bolsa 50 pzas)',
    'Acero zincado, norma SAE.',
    (select id from public.categories where name = 'Tornillería'),
    (select id from public.brands where name = 'Hermex'),
    (select id from public.units_of_measure where name = 'Bolsa'),
    22.00,
    39.00,
    10,
    true,
    true,
    'https://via.placeholder.com/400x400/38a169/ffffff?text=TOR-005%20Arandela%20Plana%201/4'
  ),
  -- Jardín
  (
    'JAR-001',
    '7502006606018',
    'Pala de punta redonda',
    'Mango de madera 1.20 m, hoja de acero templado.',
    (select id from public.categories where name = 'Jardín'),
    (select id from public.brands where name = 'Truper'),
    (select id from public.units_of_measure where name = 'Pieza'),
    185.00,
    289.00,
    3,
    true,
    true,
    'https://via.placeholder.com/400x400/276749/ffffff?text=JAR-001%20Pala%20Punta%20Redonda'
  ),
  (
    'JAR-002',
    '7502006606025',
    'Rastrillo de 14 dientes',
    'Cabeza de acero, mango de madera 1.50 m.',
    (select id from public.categories where name = 'Jardín'),
    (select id from public.brands where name = 'Truper'),
    (select id from public.units_of_measure where name = 'Pieza'),
    125.00,
    199.00,
    4,
    true,
    true,
    'https://via.placeholder.com/400x400/276749/ffffff?text=JAR-002%20Rastrillo%2014%20Dientes'
  ),
  (
    'JAR-003',
    '7502006606032',
    'Manguera de jardín 1/2" x 20 m',
    'PVC reforzado, resistente a UV, conexiones incluidas.',
    (select id from public.categories where name = 'Jardín'),
    (select id from public.brands where name = 'Truper'),
    (select id from public.units_of_measure where name = 'Pieza'),
    285.00,
    429.00,
    2,
    true,
    true,
    'https://via.placeholder.com/400x400/276749/ffffff?text=JAR-003%20Manguera%20Jardin%2020m'
  ),
  (
    'JAR-004',
    '7502006606049',
    'Tijera de podar bypass 8"',
    'Hoja de acero al carbono, corte limpio.',
    (select id from public.categories where name = 'Jardín'),
    (select id from public.brands where name = 'Pretul'),
    (select id from public.units_of_measure where name = 'Pieza'),
    145.00,
    229.00,
    5,
    true,
    true,
    'https://via.placeholder.com/400x400/276749/ffffff?text=JAR-004%20Tijera%20Podar%20Bypass%208'
  ),
  -- Seguridad
  (
    'SEG-001',
    '7503006607014',
    'Candado de bronce 40 mm',
    'Arco de acero cementado, 3 llaves.',
    (select id from public.categories where name = 'Seguridad'),
    (select id from public.brands where name = 'Truper'),
    (select id from public.units_of_measure where name = 'Pieza'),
    85.00,
    139.00,
    8,
    true,
    true,
    'https://via.placeholder.com/400x400/742a2a/ffffff?text=SEG-001%20Candado%20Bronce%2040mm'
  ),
  (
    'SEG-002',
    '7503006607021',
    'Cerrojo de seguridad 4"',
    'Acero cromado, instalación en puerta.',
    (select id from public.categories where name = 'Seguridad'),
    (select id from public.brands where name = 'Hermex'),
    (select id from public.units_of_measure where name = 'Pieza'),
    65.00,
    109.00,
    6,
    true,
    true,
    'https://via.placeholder.com/400x400/742a2a/ffffff?text=SEG-002%20Cerrojo%20Seguridad%204'
  ),
  (
    'SEG-003',
    '7503006607038',
    'Bisagra de seguridad 3" (par)',
    'Acero, pasadores inmutables, tornillos incluidos.',
    (select id from public.categories where name = 'Seguridad'),
    (select id from public.brands where name = 'Hermex'),
    (select id from public.units_of_measure where name = 'Par'),
    42.00,
    69.00,
    10,
    true,
    true,
    'https://via.placeholder.com/400x400/742a2a/ffffff?text=SEG-003%20Bisagra%20Seguridad%203'
  ),
  -- Adhesivos
  (
    'ADH-001',
    '7504006608010',
    'Silicón 100% acetoxi 300 ml transparente',
    'Sellador multipropósito, curado neutro.',
    (select id from public.categories where name = 'Adhesivos'),
    (select id from public.brands where name = 'Foset'),
    (select id from public.units_of_measure where name = 'Pieza'),
    58.00,
    89.00,
    10,
    true,
    true,
    'https://via.placeholder.com/400x400/805ad5/ffffff?text=ADH-001%20Silicon%20Acetoxi%20300ml'
  ),
  (
    'ADH-002',
    '7504006608027',
    'Pegamento epóxico 25 ml',
    'Bicomponente, resistencia extrema, 5 min.',
    (select id from public.categories where name = 'Adhesivos'),
    (select id from public.brands where name = '3M'),
    (select id from public.units_of_measure where name = 'Pieza'),
    45.00,
    75.00,
    12,
    true,
    true,
    'https://via.placeholder.com/400x400/805ad5/ffffff?text=ADH-002%20Epoxico%2025ml'
  ),
  (
    'ADH-003',
    '7504006608034',
    'Cinta de montaje doble cara 19mm x 1.5m',
    'Espuma acrílica, alta adherencia.',
    (select id from public.categories where name = 'Adhesivos'),
    (select id from public.brands where name = '3M'),
    (select id from public.units_of_measure where name = 'Rollo'),
    72.00,
    119.00,
    8,
    true,
    true,
    'https://via.placeholder.com/400x400/805ad5/ffffff?text=ADH-003%20Cinta%20Montaje%2019mm'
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
    -- Originales
    ('HER-001', 2::numeric),
    ('HER-002', 10::numeric),
    ('PLO-001', 30::numeric),
    ('ELE-001', 5::numeric),
    ('PIN-001', 4::numeric),
    ('TOR-001', 1::numeric),
    -- Herramientas nuevas
    ('HER-003', 15::numeric),
    ('HER-004', 8::numeric),
    ('HER-005', 12::numeric),
    ('HER-006', 10::numeric),
    ('HER-007', 5::numeric),
    -- Plomería nueva
    ('PLO-002', 50::numeric),
    ('PLO-003', 40::numeric),
    ('PLO-004', 12::numeric),
    ('PLO-005', 60::numeric),
    ('PLO-006', 8::numeric),
    -- Eléctrico nuevo
    ('ELE-002', 40::numeric),
    ('ELE-003', 35::numeric),
    ('ELE-004', 100::numeric),
    ('ELE-005', 30::numeric),
    ('ELE-006', 20::numeric),
    -- Pintura nueva
    ('PIN-002', 8::numeric),
    ('PIN-003', 20::numeric),
    ('PIN-004', 25::numeric),
    ('PIN-005', 15::numeric),
    -- Tornillería nueva
    ('TOR-002', 12::numeric),
    ('TOR-003', 10::numeric),
    ('TOR-004', 5::numeric),
    ('TOR-005', 20::numeric),
    -- Jardín
    ('JAR-001', 6::numeric),
    ('JAR-002', 8::numeric),
    ('JAR-003', 4::numeric),
    ('JAR-004', 10::numeric),
    -- Seguridad
    ('SEG-001', 15::numeric),
    ('SEG-002', 12::numeric),
    ('SEG-003', 20::numeric),
    -- Adhesivos
    ('ADH-001', 20::numeric),
    ('ADH-002', 25::numeric),
    ('ADH-003', 15::numeric)
) as v(sku, quantity)
join public.products p on p.sku = v.sku
where not exists (
  select 1 from public.inventory_movements m where m.product_id = p.id
);
