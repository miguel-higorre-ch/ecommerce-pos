-- Sales, sale items, and split payments.
create type public.payment_method as enum ('CASH', 'CARD', 'QR', 'TRANSFER');
create type public.sale_status as enum ('COMPLETED', 'VOIDED');

create sequence if not exists public.sale_receipt_seq start 1;

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  receipt_number text not null,
  status public.sale_status not null default 'COMPLETED',
  subtotal numeric(12, 2) not null default 0 check (subtotal >= 0),
  discount_total numeric(12, 2) not null default 0 check (discount_total >= 0),
  total numeric(12, 2) not null default 0 check (total >= 0),
  paid_total numeric(12, 2) not null default 0 check (paid_total >= 0),
  change_total numeric(12, 2) not null default 0 check (change_total >= 0),
  cashier_id uuid not null references public.profiles (id) on delete restrict,
  idempotency_key text not null,
  notes text,
  voided_at timestamptz,
  voided_by uuid references public.profiles (id) on delete set null,
  void_reason text,
  created_at timestamptz not null default now(),
  constraint sales_receipt_number_unique unique (receipt_number),
  constraint sales_idempotency_key_unique unique (idempotency_key)
);

create index if not exists sales_created_idx on public.sales (created_at desc);
create index if not exists sales_cashier_idx on public.sales (cashier_id);

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  sku_snapshot text not null,
  name_snapshot text not null,
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  quantity numeric(12, 3) not null check (quantity > 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  cost_snapshot numeric(12, 2) not null default 0 check (cost_snapshot >= 0),
  created_at timestamptz not null default now()
);

create index if not exists sale_items_sale_idx on public.sale_items (sale_id);
create index if not exists sale_items_product_idx on public.sale_items (product_id);

create table if not exists public.sale_payments (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales (id) on delete cascade,
  method public.payment_method not null,
  amount numeric(12, 2) not null check (amount > 0),
  reference text,
  created_at timestamptz not null default now()
);

create index if not exists sale_payments_sale_idx on public.sale_payments (sale_id);
