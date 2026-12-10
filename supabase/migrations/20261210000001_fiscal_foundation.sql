-- Fiscal foundation for a SIAT-ready store that still operates without invoicing.
--
-- Design rules:
--   * Costs use numeric(18, 6); monetary amounts use numeric(18, 2).
--   * The valuation method is locked to CPP_MOVIL. LIFO/PEPS are not offered.
--   * Billing is opt-in: INTERNAL_ONLY is the default and does not contact SIAT.
--   * The kardex keeps unit cost, total cost and the running average cost.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'billing_mode') then
    create type public.billing_mode as enum ('INTERNAL_ONLY', 'SIAT');
  end if;

  if not exists (select 1 from pg_type where typname = 'comprobante_type') then
    create type public.comprobante_type as enum ('NOTA_VENTA_INTERNA', 'FACTURA_SIAT');
  end if;

  if not exists (select 1 from pg_type where typname = 'siat_environment') then
    create type public.siat_environment as enum ('TEST', 'PRODUCTION');
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Store settings (singleton row)
-- ---------------------------------------------------------------------------
create table if not exists public.store_settings (
  id boolean primary key default true,
  store_name text not null default 'Ferretería',
  legal_name text,
  tax_id text,
  address text,
  phone text,
  email text,
  currency text not null default 'BOB',
  timezone text not null default 'America/La_Paz',
  receipt_footer text,
  manager_discount_limit numeric(5, 4) not null default 0.10
    check (manager_discount_limit >= 0 and manager_discount_limit <= 1),
  allow_negative_stock boolean not null default false,
  -- Valuation method is a locked management parameter, not a user preference.
  metodo_valuacion_inventario text not null default 'CPP_MOVIL'
    check (metodo_valuacion_inventario = 'CPP_MOVIL'),
  iva_rate numeric(5, 4) not null default 0.13
    check (iva_rate >= 0 and iva_rate < 1),
  billing_mode public.billing_mode not null default 'INTERNAL_ONLY',
  tipo_comprobante_default public.comprobante_type not null default 'NOTA_VENTA_INTERNA',
  siat_environment public.siat_environment not null default 'TEST',
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_settings_singleton check (id),
  -- INTERNAL_ONLY can never default to a fiscal invoice.
  constraint store_settings_billing_consistency check (
    billing_mode = 'SIAT'
    or tipo_comprobante_default = 'NOTA_VENTA_INTERNA'
  )
);

insert into public.store_settings (id)
values (true)
on conflict (id) do nothing;

drop trigger if exists set_store_settings_updated_at on public.store_settings;
create trigger set_store_settings_updated_at
  before update on public.store_settings
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Customers (walk-in sales remain allowed with a null customer_id)
-- ---------------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  doc_type text not null default 'CI'
    check (doc_type in ('CI', 'NIT', 'PASSPORT', 'FOREIGN_ID', 'OTHER')),
  doc_number text,
  name text not null,
  email text,
  phone text,
  address text,
  notes text,
  is_active boolean not null default true,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists customers_doc_unique
  on public.customers (doc_type, doc_number)
  where doc_number is not null;
create index if not exists customers_name_trgm_idx
  on public.customers using gin (name extensions.gin_trgm_ops);
create index if not exists customers_phone_idx on public.customers (phone);

drop trigger if exists set_customers_updated_at on public.customers;
create trigger set_customers_updated_at
  before update on public.customers
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Audit log (append-only)
-- ---------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  actor_role public.app_role,
  action text not null,
  entity_type text not null,
  entity_id text,
  before_data jsonb,
  after_data jsonb,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_entity_idx
  on public.audit_logs (entity_type, entity_id);
create index if not exists audit_logs_actor_idx on public.audit_logs (actor_id);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- Product fiscal metadata + precision widening
-- ---------------------------------------------------------------------------
alter table public.products
  add column if not exists iva_rate numeric(5, 4) not null default 0.13
    check (iva_rate >= 0 and iva_rate < 1),
  add column if not exists sin_product_code text;

alter table public.products
  alter column cost_price type numeric(18, 6);

alter table public.inventory_balances
  alter column average_cost type numeric(18, 6);

alter table public.sale_items
  alter column cost_snapshot type numeric(18, 6);

alter table public.purchase_order_items
  alter column unit_cost type numeric(18, 6);

alter table public.goods_receipt_items
  alter column unit_cost type numeric(18, 6);

-- The kardex must be self-explanatory: quantity, unit cost, total cost and the
-- running average cost after the movement.
alter table public.inventory_movements
  add column if not exists unit_cost numeric(18, 6)
    check (unit_cost is null or unit_cost >= 0),
  add column if not exists total_cost numeric(18, 2)
    check (total_cost is null or total_cost >= 0),
  add column if not exists balance_cost numeric(18, 6)
    check (balance_cost is null or balance_cost >= 0);
