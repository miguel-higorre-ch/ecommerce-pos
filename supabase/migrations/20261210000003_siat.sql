-- SIAT billing schema. The tables exist from day one, but are only written when
-- store_settings.billing_mode = 'SIAT'. INTERNAL_ONLY never touches them.

create table if not exists public.siat_settings (
  id boolean primary key default true,
  nit text,
  business_name text,
  economic_activity_code text,
  branch_code integer not null default 0 check (branch_code >= 0),
  pos_code integer not null default 0 check (pos_code >= 0),
  modality text not null default 'ELECTRONIC_ONLINE'
    check (modality in ('ELECTRONIC_ONLINE', 'COMPUTERIZED_ONLINE')),
  environment public.siat_environment not null default 'TEST',
  resolution_number text,
  legend text,
  -- Server-side reference/identifier only. Certificates and private keys are
  -- never stored in the database or shipped to the client bundle.
  certificate_ref text,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint siat_settings_singleton check (id)
);

insert into public.siat_settings (id)
values (true)
on conflict (id) do nothing;

drop trigger if exists set_siat_settings_updated_at on public.siat_settings;
create trigger set_siat_settings_updated_at
  before update on public.siat_settings
  for each row
  execute function public.set_updated_at();

-- CUFD (unique code of the day / billing cycle) lifecycle.
create table if not exists public.siat_cufd (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  pos_code integer not null check (pos_code >= 0),
  modality text not null
    check (modality in ('ELECTRONIC_ONLINE', 'COMPUTERIZED_ONLINE')),
  environment public.siat_environment not null default 'TEST',
  valid_from timestamptz not null,
  valid_to timestamptz not null,
  status text not null default 'ACTIVE'
    check (status in ('ACTIVE', 'EXHAUSTED', 'EXPIRED', 'UNUSED_REPORTED')),
  max_invoices integer check (max_invoices is null or max_invoices > 0),
  issued_count integer not null default 0 check (issued_count >= 0),
  raw_response jsonb,
  created_at timestamptz not null default now(),
  constraint siat_cufd_code_environment_unique unique (code, environment),
  constraint siat_cufd_validity check (valid_to > valid_from)
);

create index if not exists siat_cufd_active_idx
  on public.siat_cufd (environment, status, valid_to desc);

-- SIN catalog mappings for products, units, payment methods, ID documents and
-- economic activities. internal_code is used for enum-like values that have no
-- UUID (e.g. CASH, CARD, CI).
create table if not exists public.siat_catalog_mappings (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null
    check (entity_type in ('PRODUCT', 'UNIT', 'PAYMENT_METHOD', 'ID_DOCUMENT', 'ECONOMIC_ACTIVITY')),
  entity_id uuid,
  internal_code text not null,
  sin_code text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint siat_catalog_mappings_unique unique (entity_type, internal_code)
);

create index if not exists siat_catalog_mappings_entity_idx
  on public.siat_catalog_mappings (entity_type, entity_id);

drop trigger if exists set_siat_catalog_mappings_updated_at on public.siat_catalog_mappings;
create trigger set_siat_catalog_mappings_updated_at
  before update on public.siat_catalog_mappings
  for each row
  execute function public.set_updated_at();

-- Invoice numbering is global per environment; the adapter is responsible for
-- formatting the final number per branch/point of sale.
create sequence if not exists public.siat_invoice_number_seq start 1;

-- Issued SIAT invoices. One sale has at most one invoice. Rows are append-only
-- from the client's point of view; only controlled RPCs may void them.
create table if not exists public.siat_invoices (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null unique references public.sales (id) on delete restrict,
  cuf text not null,
  cufd_id uuid references public.siat_cufd (id) on delete restrict,
  invoice_number bigint not null,
  invoice_number_text text not null,
  issued_at timestamptz not null default now(),
  environment public.siat_environment not null default 'TEST',
  customer_doc_type text,
  customer_doc_number text,
  customer_name text,
  monto_neto numeric(18, 2) not null check (monto_neto >= 0),
  monto_iva numeric(18, 2) not null check (monto_iva >= 0),
  monto_total numeric(18, 2) not null check (monto_total >= 0),
  status text not null default 'ISSUED'
    check (status in ('ISSUED', 'VOIDED', 'CONTINGENCY', 'REJECTED')),
  qr_data text,
  xml_payload text,
  siat_response jsonb,
  voided_at timestamptz,
  voided_by uuid references public.profiles (id) on delete set null,
  void_reason text,
  created_at timestamptz not null default now(),
  constraint siat_invoices_number_unique unique (environment, invoice_number),
  constraint siat_invoices_amounts check (monto_total = monto_neto + monto_iva)
);

create index if not exists siat_invoices_issued_idx
  on public.siat_invoices (environment, issued_at desc);
create index if not exists siat_invoices_status_idx on public.siat_invoices (status);

-- Significant events and offline contingency windows.
create table if not exists public.siat_contingency_events (
  id uuid primary key default gen_random_uuid(),
  event_code text not null,
  description text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  status text not null default 'OPEN'
    check (status in ('OPEN', 'CLOSED', 'REPORTED')),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint siat_contingency_window check (ended_at is null or ended_at >= started_at)
);

create index if not exists siat_contingency_status_idx
  on public.siat_contingency_events (status, started_at desc);

-- Daily reconciliation report.
create table if not exists public.siat_daily_reports (
  id uuid primary key default gen_random_uuid(),
  report_date date not null,
  environment public.siat_environment not null default 'TEST',
  cufd_id uuid references public.siat_cufd (id) on delete set null,
  invoices_issued integer not null default 0 check (invoices_issued >= 0),
  invoices_not_issued integer not null default 0 check (invoices_not_issued >= 0),
  total_amount numeric(18, 2) not null default 0 check (total_amount >= 0),
  amounts_by_payment_method jsonb not null default '{}'::jsonb,
  contingency_summary jsonb,
  submitted_at timestamptz,
  siat_response jsonb,
  created_at timestamptz not null default now(),
  constraint siat_daily_reports_unique unique (environment, report_date)
);

create index if not exists siat_daily_reports_date_idx
  on public.siat_daily_reports (report_date desc);
