-- RLS and audit wiring for the fiscal foundation and SIAT tables.

-- ---------------------------------------------------------------------------
-- Store settings
-- ---------------------------------------------------------------------------
alter table public.store_settings enable row level security;

revoke all on public.store_settings from anon, authenticated;
grant select on public.store_settings to authenticated;
grant update on public.store_settings to authenticated;

drop policy if exists store_settings_select on public.store_settings;
create policy store_settings_select
  on public.store_settings
  for select
  to authenticated
  using (public.current_user_role() is not null);

drop policy if exists store_settings_update on public.store_settings;
create policy store_settings_update
  on public.store_settings
  for update
  to authenticated
  using (public.current_user_role() = 'ADMIN')
  with check (public.current_user_role() = 'ADMIN');

create or replace function public.audit_store_settings_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_logs (
    actor_id,
    actor_role,
    action,
    entity_type,
    entity_id,
    before_data,
    after_data
  )
  values (
    auth.uid(),
    public.current_user_role(),
    'STORE_SETTINGS_UPDATED',
    'store_settings',
    'singleton',
    to_jsonb(old),
    to_jsonb(new)
  );

  return new;
end;
$$;

drop trigger if exists audit_store_settings_change on public.store_settings;
create trigger audit_store_settings_change
  after update on public.store_settings
  for each row
  execute function public.audit_store_settings_change();

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
alter table public.customers enable row level security;

revoke all on public.customers from anon, authenticated;
grant select, insert, update on public.customers to authenticated;
grant delete on public.customers to authenticated;

drop policy if exists customers_select on public.customers;
create policy customers_select
  on public.customers
  for select
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER', 'CASHIER'));

drop policy if exists customers_insert on public.customers;
create policy customers_insert
  on public.customers
  for insert
  to authenticated
  with check (public.current_user_role() in ('ADMIN', 'MANAGER', 'CASHIER'));

drop policy if exists customers_update on public.customers;
create policy customers_update
  on public.customers
  for update
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER'))
  with check (public.current_user_role() in ('ADMIN', 'MANAGER'));

drop policy if exists customers_delete on public.customers;
create policy customers_delete
  on public.customers
  for delete
  to authenticated
  using (public.current_user_role() = 'ADMIN');

-- ---------------------------------------------------------------------------
-- Audit log: readable by management, writable only through security-definer
-- functions. No grants for insert/update/delete.
-- ---------------------------------------------------------------------------
alter table public.audit_logs enable row level security;

revoke all on public.audit_logs from anon, authenticated;
grant select on public.audit_logs to authenticated;

drop policy if exists audit_logs_select on public.audit_logs;
create policy audit_logs_select
  on public.audit_logs
  for select
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER'));

revoke all on function public.audit_store_settings_change() from public;

-- The inventory UI shows the running CPP to staff who can access inventory.
-- (Product cost prices are already readable by authenticated staff.)
grant select (average_cost) on public.inventory_balances to authenticated;

-- ---------------------------------------------------------------------------
-- SIAT configuration
-- ---------------------------------------------------------------------------
alter table public.siat_settings enable row level security;
alter table public.siat_cufd enable row level security;
alter table public.siat_catalog_mappings enable row level security;
alter table public.siat_invoices enable row level security;
alter table public.siat_contingency_events enable row level security;
alter table public.siat_daily_reports enable row level security;

revoke all on public.siat_settings from anon, authenticated;
revoke all on public.siat_cufd from anon, authenticated;
revoke all on public.siat_catalog_mappings from anon, authenticated;
revoke all on public.siat_invoices from anon, authenticated;
revoke all on public.siat_contingency_events from anon, authenticated;
revoke all on public.siat_daily_reports from anon, authenticated;

grant select, update on public.siat_settings to authenticated;
grant select on public.siat_cufd to authenticated;
grant select, insert, update, delete on public.siat_catalog_mappings to authenticated;
grant select on public.siat_invoices to authenticated;
grant select on public.siat_contingency_events to authenticated;
grant select on public.siat_daily_reports to authenticated;

drop policy if exists siat_settings_select on public.siat_settings;
create policy siat_settings_select
  on public.siat_settings
  for select
  to authenticated
  using (public.current_user_role() = 'ADMIN');

drop policy if exists siat_settings_update on public.siat_settings;
create policy siat_settings_update
  on public.siat_settings
  for update
  to authenticated
  using (public.current_user_role() = 'ADMIN')
  with check (public.current_user_role() = 'ADMIN');

drop policy if exists siat_cufd_select on public.siat_cufd;
create policy siat_cufd_select
  on public.siat_cufd
  for select
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER'));

drop policy if exists siat_catalog_mappings_select on public.siat_catalog_mappings;
create policy siat_catalog_mappings_select
  on public.siat_catalog_mappings
  for select
  to authenticated
  using (public.current_user_role() is not null);

drop policy if exists siat_catalog_mappings_write on public.siat_catalog_mappings;
create policy siat_catalog_mappings_write
  on public.siat_catalog_mappings
  for all
  to authenticated
  using (public.current_user_role() = 'ADMIN')
  with check (public.current_user_role() = 'ADMIN');

drop policy if exists siat_invoices_select on public.siat_invoices;
create policy siat_invoices_select
  on public.siat_invoices
  for select
  to authenticated
  using (
    public.current_user_role() in ('ADMIN', 'MANAGER')
    or (
      public.current_user_role() = 'CASHIER'
      and exists (
        select 1
        from public.sales s
        where s.id = siat_invoices.sale_id
          and s.cashier_id = auth.uid()
      )
    )
  );

drop policy if exists siat_contingency_events_select on public.siat_contingency_events;
create policy siat_contingency_events_select
  on public.siat_contingency_events
  for select
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER'));

drop policy if exists siat_daily_reports_select on public.siat_daily_reports;
create policy siat_daily_reports_select
  on public.siat_daily_reports
  for select
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER'));

create or replace function public.audit_siat_settings_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_logs (
    actor_id,
    actor_role,
    action,
    entity_type,
    entity_id,
    before_data,
    after_data
  )
  values (
    auth.uid(),
    public.current_user_role(),
    'SIAT_SETTINGS_UPDATED',
    'siat_settings',
    'singleton',
    to_jsonb(old) - 'certificate_ref',
    to_jsonb(new) - 'certificate_ref'
  );

  return new;
end;
$$;

drop trigger if exists audit_siat_settings_change on public.siat_settings;
create trigger audit_siat_settings_change
  after update on public.siat_settings
  for each row
  execute function public.audit_siat_settings_change();

revoke all on function public.audit_siat_settings_change() from public;
