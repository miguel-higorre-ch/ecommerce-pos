-- Suppliers, purchase orders, and goods receipts.
create type public.po_status as enum ('DRAFT', 'SUBMITTED', 'PARTIAL', 'RECEIVED', 'CANCELLED');

create sequence if not exists public.purchase_order_seq start 1;
create sequence if not exists public.goods_receipt_seq start 1;

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_name text,
  phone text,
  email text,
  address text,
  tax_id text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint suppliers_name_unique unique (name)
);

create index if not exists suppliers_name_idx on public.suppliers (name);

create table if not exists public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null,
  supplier_id uuid not null references public.suppliers (id) on delete restrict,
  status public.po_status not null default 'DRAFT',
  supplier_reference text,
  notes text,
  total numeric(12, 2) not null default 0 check (total >= 0),
  created_by uuid not null references public.profiles (id) on delete restrict,
  submitted_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id) on delete set null,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint purchase_orders_number_unique unique (order_number)
);

create index if not exists purchase_orders_created_idx on public.purchase_orders (created_at desc);
create index if not exists purchase_orders_supplier_idx on public.purchase_orders (supplier_id);
create index if not exists purchase_orders_status_idx on public.purchase_orders (status);

create table if not exists public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  quantity_ordered numeric(12, 3) not null check (quantity_ordered > 0),
  unit_cost numeric(12, 2) not null check (unit_cost >= 0),
  quantity_received numeric(12, 3) not null default 0 check (quantity_received >= 0),
  created_at timestamptz not null default now(),
  constraint purchase_order_items_order_product_unique unique (purchase_order_id, product_id),
  constraint purchase_order_items_received_within_ordered
    check (quantity_received <= quantity_ordered)
);

create index if not exists purchase_order_items_order_idx
  on public.purchase_order_items (purchase_order_id);
create index if not exists purchase_order_items_product_idx
  on public.purchase_order_items (product_id);

create table if not exists public.goods_receipts (
  id uuid primary key default gen_random_uuid(),
  receipt_number text not null,
  purchase_order_id uuid not null references public.purchase_orders (id) on delete restrict,
  supplier_id uuid not null references public.suppliers (id) on delete restrict,
  supplier_reference text,
  notes text,
  total_cost numeric(12, 2) not null default 0 check (total_cost >= 0),
  received_by uuid not null references public.profiles (id) on delete restrict,
  idempotency_key text not null,
  received_at timestamptz not null default now(),
  constraint goods_receipts_number_unique unique (receipt_number),
  constraint goods_receipts_idempotency_unique unique (idempotency_key)
);

create index if not exists goods_receipts_order_idx on public.goods_receipts (purchase_order_id);
create index if not exists goods_receipts_received_idx on public.goods_receipts (received_at desc);

create table if not exists public.goods_receipt_items (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references public.goods_receipts (id) on delete cascade,
  purchase_order_item_id uuid not null references public.purchase_order_items (id) on delete restrict,
  product_id uuid not null references public.products (id) on delete restrict,
  quantity_received numeric(12, 3) not null check (quantity_received > 0),
  unit_cost numeric(12, 2) not null check (unit_cost >= 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create index if not exists goods_receipt_items_receipt_idx
  on public.goods_receipt_items (receipt_id);
create index if not exists goods_receipt_items_order_item_idx
  on public.goods_receipt_items (purchase_order_item_id);

drop trigger if exists set_suppliers_updated_at on public.suppliers;
create trigger set_suppliers_updated_at
  before update on public.suppliers
  for each row
  execute function public.set_updated_at();

drop trigger if exists set_purchase_orders_updated_at on public.purchase_orders;
create trigger set_purchase_orders_updated_at
  before update on public.purchase_orders
  for each row
  execute function public.set_updated_at();
