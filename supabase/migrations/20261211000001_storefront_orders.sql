-- Storefront orders, items, stock reservations, payments, and settings.
-- Phase 1: MVP with manual payments.
-- Precisiones: cantidades numeric(12,3); dinero numeric(12,2).
-- IDs: uuid con gen_random_uuid() para todas las PK nuevas.

-- ---------------------------------------------------------------------------
-- Enums for order statuses (not used as types yet, kept as text with CHECKs)
-- ---------------------------------------------------------------------------
-- payment_status: pending, proof_submitted, paid, rejected, expired, cancelled
-- fulfillment_status: new, preparing, ready_for_pickup, shipped, completed, cancelled

-- ---------------------------------------------------------------------------
-- orders
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  public_token uuid not null default gen_random_uuid() unique,
  idempotency_key text unique,

  customer_id uuid references public.customers (id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,

  -- Aligned with customers.doc_type
  doc_type text check (doc_type in ('CI', 'NIT', 'PASSPORT', 'FOREIGN_ID', 'OTHER')),
  doc_number text,
  legal_name text,

  delivery_method text not null check (delivery_method in ('pickup', 'delivery')),
  delivery_address text,

  subtotal numeric(12, 2) not null check (subtotal >= 0),
  discount_total numeric(12, 2) not null default 0 check (discount_total >= 0),
  tax_total numeric(12, 2) not null default 0 check (tax_total >= 0),
  promotion_code text,
  total numeric(12, 2) not null check (total >= 0 and total = subtotal - discount_total + tax_total),

  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'proof_submitted', 'paid', 'rejected', 'expired', 'cancelled')),
  fulfillment_status text not null default 'new'
    check (fulfillment_status in ('new', 'preparing', 'ready_for_pickup', 'shipped', 'completed', 'cancelled')),

  expires_at timestamptz,
  sale_id uuid unique references public.sales (id) on delete restrict,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_payment_status_idx on public.orders (payment_status);
create index if not exists orders_fulfillment_status_idx on public.orders (fulfillment_status);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_customer_id_idx on public.orders (customer_id);
create index if not exists orders_expires_at_idx on public.orders (expires_at) where expires_at is not null;

drop trigger if exists set_orders_updated_at on public.orders;
create trigger set_orders_updated_at
  before update on public.orders
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- order_items
-- ---------------------------------------------------------------------------
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  sku_snapshot text not null,
  name_snapshot text not null,
  quantity numeric(12, 3) not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0), -- neto
  line_total numeric(12, 2) not null check (line_total >= 0),
  constraint order_items_order_product_unique unique (order_id, product_id)
);

create index if not exists order_items_order_idx on public.order_items (order_id);
create index if not exists order_items_product_idx on public.order_items (product_id);

-- ---------------------------------------------------------------------------
-- stock_reservations
-- ---------------------------------------------------------------------------
-- released_at IS NULL = reserva activa
create table if not exists public.stock_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  quantity numeric(12, 3) not null check (quantity > 0),
  released_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists stock_reservations_active_unique
  on public.stock_reservations (order_id, product_id)
  where released_at is null;

create index if not exists stock_reservations_active_product_idx
  on public.stock_reservations (product_id)
  where released_at is null;

-- ---------------------------------------------------------------------------
-- order_payments
-- ---------------------------------------------------------------------------
-- provider: manual_qr | manual_transfer | pay_at_store | libelula | ...
-- status mirrors order.payment_status
create table if not exists public.order_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  provider text not null,
  provider_ref text,
  amount numeric(12, 2) not null check (amount > 0),
  status text not null default 'pending'
    check (status in ('pending', 'proof_submitted', 'paid', 'rejected', 'expired', 'cancelled')),
  proof_path text, -- ruta en el bucket privado de Supabase Storage (F1-04)
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  reject_reason text,
  created_at timestamptz not null default now(),
  unique (provider, provider_ref)
);

create index if not exists order_payments_order_idx on public.order_payments (order_id);

-- ---------------------------------------------------------------------------
-- storefront_settings (key/value, convive con el singleton store_settings)
-- ---------------------------------------------------------------------------
create table if not exists public.storefront_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

drop trigger if exists set_storefront_settings_updated_at on public.storefront_settings;
create trigger set_storefront_settings_updated_at
  before update on public.storefront_settings
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Seed data for storefront_settings
-- ---------------------------------------------------------------------------
-- order_expiry_hours: 24 (default order expiration)
-- invoicing_enabled: false (Fase 1 no factura)
-- admin_discount_limit: 0.20 (20% tope para ADMIN, como fracción 0-1)
-- payment_methods_enabled: métodos manuales habilitados
-- bank_accounts: datos de cobro de ejemplo
-- qr_image_path: ruta del QR (pendiente definir)
-- pickup_address: dirección de retiro
-- whatsapp_number: número para contacto
insert into public.storefront_settings (key, value) values
  ('order_expiry_hours', '24'::jsonb),
  ('invoicing_enabled', 'false'::jsonb),
  ('admin_discount_limit', '0.20'::jsonb),
  ('payment_methods_enabled', '["manual_qr", "manual_transfer", "pay_at_store"]'::jsonb),
  ('bank_accounts', '[
    {"name": "Banco Nacional de Bolivia", "account_type": "checking", "account_number": "1234567890", "holder_name": "Ferretería El Tornillo S.R.L.", "holder_ci": "1234567 LP"},
    {"name": "Banco Unión", "account_type": "savings", "account_number": "0987654321", "holder_name": "Ferretería El Tornillo S.R.L.", "holder_ci": "1234567 LP"}
  ]'::jsonb),
  ('qr_image_path', '""'::jsonb),
  ('pickup_address', '"Av. Principal #123, Zona Central, La Paz, Bolivia"'::jsonb),
  ('whatsapp_number', '"+59171234567"'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Down migration (rollback) - uncomment to use
-- ---------------------------------------------------------------------------
-- drop trigger if exists set_storefront_settings_updated_at on public.storefront_settings;
-- drop table if exists public.storefront_settings;
-- drop index if exists order_payments_order_idx;
-- drop table if exists public.order_payments;
-- drop index if exists stock_reservations_active_product_idx;
-- drop index if exists stock_reservations_active_unique;
-- drop table if exists public.stock_reservations;
-- drop index if exists order_items_product_idx;
-- drop index if exists order_items_order_idx;
-- drop table if exists public.order_items;
-- drop index if exists orders_expires_at_idx;
-- drop index if exists orders_customer_id_idx;
-- drop index if exists orders_created_idx;
-- drop index if exists orders_fulfillment_status_idx;
-- drop index if exists orders_payment_status_idx;
-- drop trigger if exists set_orders_updated_at on public.orders;
-- drop table if exists public.orders;