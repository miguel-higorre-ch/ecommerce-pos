-- Stock counts: snapshot the system quantity, record counted quantities, and
-- confirm into adjustment movements.
create type public.stock_count_status as enum ('DRAFT', 'CONFIRMED', 'CANCELLED');

create table if not exists public.stock_counts (
  id uuid primary key default gen_random_uuid(),
  status public.stock_count_status not null default 'DRAFT',
  notes text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  confirmed_by uuid references public.profiles (id) on delete set null,
  confirmed_at timestamptz
);

create table if not exists public.stock_count_items (
  id uuid primary key default gen_random_uuid(),
  count_id uuid not null references public.stock_counts (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  system_quantity numeric(12, 3) not null default 0,
  counted_quantity numeric(12, 3) check (counted_quantity is null or counted_quantity >= 0),
  created_at timestamptz not null default now(),
  constraint stock_count_items_count_product_unique unique (count_id, product_id)
);

create index if not exists stock_count_items_count_idx on public.stock_count_items (count_id);
create index if not exists stock_counts_created_idx on public.stock_counts (created_at desc);
