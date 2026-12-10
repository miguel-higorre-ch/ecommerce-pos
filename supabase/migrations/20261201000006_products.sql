-- Products and their price history. Stock balances arrive in the inventory phase.
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null,
  barcode text,
  name text not null,
  description text,
  category_id uuid references public.categories (id) on delete set null,
  brand_id uuid references public.brands (id) on delete set null,
  unit_id uuid not null references public.units_of_measure (id) on delete restrict,
  cost_price numeric(12, 2) not null default 0 check (cost_price >= 0),
  sale_price numeric(12, 2) not null default 0 check (sale_price >= 0),
  minimum_stock numeric(12, 3) not null default 0 check (minimum_stock >= 0),
  is_active boolean not null default true,
  image_blob_url text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_sku_unique unique (sku),
  constraint products_barcode_unique unique (barcode)
);

create index if not exists products_category_id_idx on public.products (category_id);
create index if not exists products_brand_id_idx on public.products (brand_id);
create index if not exists products_unit_id_idx on public.products (unit_id);
create index if not exists products_active_idx on public.products (is_active);
create index if not exists products_name_trgm_idx on public.products using gin (name extensions.gin_trgm_ops);

drop trigger if exists set_products_updated_at on public.products;
create trigger set_products_updated_at
  before update on public.products
  for each row
  execute function public.set_updated_at();

create table if not exists public.product_price_history (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  old_sale_price numeric(12, 2),
  new_sale_price numeric(12, 2),
  old_cost_price numeric(12, 2),
  new_cost_price numeric(12, 2),
  changed_by uuid references public.profiles (id) on delete set null,
  changed_at timestamptz not null default now()
);

create index if not exists product_price_history_product_idx
  on public.product_price_history (product_id, changed_at desc);
