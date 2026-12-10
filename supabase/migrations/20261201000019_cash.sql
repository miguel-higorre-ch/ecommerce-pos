-- Cash registers, sessions, and drawer movements.
create type public.cash_session_status as enum ('OPEN', 'CLOSED');
create type public.cash_movement_type as enum ('IN', 'OUT', 'SALE', 'REFUND');

create table if not exists public.cash_registers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint cash_registers_name_unique unique (name)
);

create table if not exists public.cash_sessions (
  id uuid primary key default gen_random_uuid(),
  register_id uuid not null references public.cash_registers (id) on delete restrict,
  opened_by uuid not null references public.profiles (id) on delete restrict,
  opened_at timestamptz not null default now(),
  opening_float numeric(12, 2) not null default 0 check (opening_float >= 0),
  status public.cash_session_status not null default 'OPEN',
  closed_at timestamptz,
  closed_by uuid references public.profiles (id) on delete set null,
  counted_cash numeric(12, 2) check (counted_cash is null or counted_cash >= 0),
  expected_cash numeric(12, 2),
  variance numeric(12, 2),
  notes text
);

create unique index if not exists cash_sessions_one_open_per_cashier
  on public.cash_sessions (opened_by)
  where status = 'OPEN';
create index if not exists cash_sessions_opened_idx on public.cash_sessions (opened_at desc);
create index if not exists cash_sessions_status_idx on public.cash_sessions (status);

create table if not exists public.cash_movements (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.cash_sessions (id) on delete cascade,
  movement_type public.cash_movement_type not null,
  amount numeric(12, 2) not null check (amount <> 0),
  reference_type text,
  reference_id uuid,
  reason text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists cash_movements_session_idx on public.cash_movements (session_id);

alter table public.sales
  add column if not exists cash_session_id uuid references public.cash_sessions (id) on delete set null;
create index if not exists sales_cash_session_idx on public.sales (cash_session_id);
