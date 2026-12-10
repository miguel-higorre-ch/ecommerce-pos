-- Inventory ledger and cached balances.
create type public.inventory_movement_type as enum (
  'OPENING',
  'PURCHASE',
  'SALE',
  'RETURN',
  'ADJUSTMENT',
  'DAMAGE',
  'REVERSAL'
);

create table if not exists public.inventory_balances (
  product_id uuid primary key references public.products (id) on delete cascade,
  quantity_on_hand numeric(12, 3) not null default 0,
  average_cost numeric(12, 2) not null default 0 check (average_cost >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete restrict,
  movement_type public.inventory_movement_type not null,
  quantity_delta numeric(12, 3) not null check (quantity_delta <> 0),
  balance_before numeric(12, 3) not null,
  balance_after numeric(12, 3) not null,
  reference_type text,
  reference_id uuid,
  reason text,
  idempotency_key text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint inventory_movements_idempotency_key_unique unique (idempotency_key)
);

create index if not exists inventory_movements_product_created_idx
  on public.inventory_movements (product_id, created_at desc);
create index if not exists inventory_movements_created_idx
  on public.inventory_movements (created_at desc);

-- Every product gets a balance row automatically.
create or replace function public.create_inventory_balance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.inventory_balances (product_id)
  values (new.id)
  on conflict (product_id) do nothing;
  return new;
end;
$$;

drop trigger if exists create_inventory_balance on public.products;
create trigger create_inventory_balance
  after insert on public.products
  for each row
  execute function public.create_inventory_balance();

insert into public.inventory_balances (product_id)
select id from public.products
on conflict (product_id) do nothing;
