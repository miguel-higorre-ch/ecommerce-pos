-- F1-03: RLS, grants, and private Storage bucket for payment proofs.
-- Phase 1: MVP with manual payments.
-- Security model: anon has NO direct access to storefront tables; staff (authenticated with active profile)
-- reads/manages according to existing role schema. Anon only accesses via RPCs and the storefront_products view.

-- ---------------------------------------------------------------------------
-- 1. Enable RLS on the 5 new tables
-- ---------------------------------------------------------------------------
alter table public.orders enable row level security;
alter table public.orders force row level security;

alter table public.order_items enable row level security;
alter table public.order_items force row level security;

alter table public.stock_reservations enable row level security;
alter table public.stock_reservations force row level security;

alter table public.order_payments enable row level security;
alter table public.order_payments force row level security;

alter table public.storefront_settings enable row level security;
alter table public.storefront_settings force row level security;

-- ---------------------------------------------------------------------------
-- 2. Revoke all default grants from anon and authenticated
--    (we will grant explicitly only what's needed)
-- ---------------------------------------------------------------------------
revoke all on public.orders from anon, authenticated;
revoke all on public.order_items from anon, authenticated;
revoke all on public.stock_reservations from anon, authenticated;
revoke all on public.order_payments from anon, authenticated;
revoke all on public.storefront_settings from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Staff policies (authenticated with active profile)
--    Using current_user_role() which returns NULL for inactive/missing profiles
-- ---------------------------------------------------------------------------

-- orders: staff can read all; ADMIN/MANAGER can manage; CASHIER can read own (if we add cashier_id later, but orders don't have one yet)
-- For now: ADMIN/MANAGER full access, INVENTORY_CLERK read-only
drop policy if exists orders_select_staff on public.orders;
create policy orders_select_staff
  on public.orders
  for select
  to authenticated
  using (public.current_user_role() is not null);

drop policy if exists orders_write_admin_manager on public.orders;
create policy orders_write_admin_manager
  on public.orders
  for all
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER'))
  with check (public.current_user_role() in ('ADMIN', 'MANAGER'));

-- order_items: follows orders visibility
drop policy if exists order_items_select_staff on public.order_items;
create policy order_items_select_staff
  on public.order_items
  for select
  to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and public.current_user_role() is not null
    )
  );

drop policy if exists order_items_write_admin_manager on public.order_items;
create policy order_items_write_admin_manager
  on public.order_items
  for all
  to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and public.current_user_role() in ('ADMIN', 'MANAGER')
    )
  )
  with check (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and public.current_user_role() in ('ADMIN', 'MANAGER')
    )
  );

-- stock_reservations: staff can read active reservations; ADMIN/MANAGER manage
drop policy if exists stock_reservations_select_staff on public.stock_reservations;
create policy stock_reservations_select_staff
  on public.stock_reservations
  for select
  to authenticated
  using (public.current_user_role() is not null);

drop policy if exists stock_reservations_write_admin_manager on public.stock_reservations;
create policy stock_reservations_write_admin_manager
  on public.stock_reservations
  for all
  to authenticated
  using (public.current_user_role() in ('ADMIN', 'MANAGER'))
  with check (public.current_user_role() in ('ADMIN', 'MANAGER'));

-- order_payments: staff can read; ADMIN/MANAGER manage (review payments)
drop policy if exists order_payments_select_staff on public.order_payments;
create policy order_payments_select_staff
  on public.order_payments
  for select
  to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_payments.order_id
        and public.current_user_role() is not null
    )
  );

drop policy if exists order_payments_write_admin_manager on public.order_payments;
create policy order_payments_write_admin_manager
  on public.order_payments
  for all
  to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_payments.order_id
        and public.current_user_role() in ('ADMIN', 'MANAGER')
    )
  )
  with check (
    exists (
      select 1 from public.orders o
      where o.id = order_payments.order_id
        and public.current_user_role() in ('ADMIN', 'MANAGER')
    )
  );

-- storefront_settings: read by all staff; write by ADMIN only
drop policy if exists storefront_settings_select_staff on public.storefront_settings;
create policy storefront_settings_select_staff
  on public.storefront_settings
  for select
  to authenticated
  using (public.current_user_role() is not null);

drop policy if exists storefront_settings_write_admin on public.storefront_settings;
create policy storefront_settings_write_admin
  on public.storefront_settings
  for all
  to authenticated
  using (public.current_user_role() = 'ADMIN')
  with check (public.current_user_role() = 'ADMIN');

-- ---------------------------------------------------------------------------
-- 4. Anon grants: ONLY select on storefront_products (already granted in F1-02)
--    No grants on the 5 new tables. Anon accesses data only via RPCs:
--    create_order, get_order, create_proof_upload, submit_payment_proof
-- ---------------------------------------------------------------------------
-- (No grants needed here - anon already has zero access by default after revoke)

-- ---------------------------------------------------------------------------
-- 5. Private Storage bucket for payment proofs
--    Bucket: payment-proofs
--    Limits: 10 MB max file size; allowed MIME: image/jpeg, image/png, image/webp, application/pdf
--    Policies: staff can read (via signed URLs from RPC); uploads via signed URLs only
-- ---------------------------------------------------------------------------

-- Create the bucket (idempotent)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-proofs',
  'payment-proofs',
  false,  -- private bucket
  10485760,  -- 10 MB in bytes
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']::text[]
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Bucket is private (public = false), so no public access by default.
-- Policies below control access. No REVOKE needed on bucket level.

-- Staff (authenticated with active profile) can read objects in the bucket
-- Note: actual reads will be via signed URLs generated by RPC, but we allow
-- direct read for staff convenience in the POS panel
create policy "staff_read_payment_proofs"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'payment-proofs'
    and public.current_user_role() is not null
  );

-- No direct insert policy for anon or authenticated.
-- Uploads happen via signed URLs from create_proof_upload RPC (SECURITY DEFINER).
-- The RPC will generate a signed upload URL with a short TTL.
-- Staff can also generate signed download URLs via RPC.

-- Admin can manage bucket objects (cleanup, etc.)
create policy "admin_manage_payment_proofs"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'payment-proofs'
    and public.current_user_role() = 'ADMIN'
  )
  with check (
    bucket_id = 'payment-proofs'
    and public.current_user_role() = 'ADMIN'
  );

-- ---------------------------------------------------------------------------
-- Down migration (rollback) - uncomment to use
-- ---------------------------------------------------------------------------
-- drop policy if exists "staff_read_payment_proofs" on storage.objects;
-- drop policy if exists "admin_manage_payment_proofs" on storage.objects;
-- delete from storage.buckets where id = 'payment-proofs';
-- Nota: la revocación de bucket no es necesaria (el bucket es privado por defecto)
--
-- drop policy if exists storefront_settings_write_admin on public.storefront_settings;
-- drop policy if exists storefront_settings_select_staff on public.storefront_settings;
-- drop policy if exists order_payments_write_admin_manager on public.order_payments;
-- drop policy if exists order_payments_select_staff on public.order_payments;
-- drop policy if exists stock_reservations_write_admin_manager on public.stock_reservations;
-- drop policy if exists stock_reservations_select_staff on public.stock_reservations;
-- drop policy if exists order_items_write_admin_manager on public.order_items;
-- drop policy if exists order_items_select_staff on public.order_items;
-- drop policy if exists orders_write_admin_manager on public.orders;
-- drop policy if exists orders_select_staff on public.orders;
--
-- grant all on public.orders to authenticated;  -- restore if needed
-- grant all on public.order_items to authenticated;
-- grant all on public.stock_reservations to authenticated;
-- grant all on public.order_payments to authenticated;
-- grant all on public.storefront_settings to authenticated;
--
-- alter table public.storefront_settings disable row level security;
-- alter table public.order_payments disable row level security;
-- alter table public.stock_reservations disable row level security;
-- alter table public.order_items disable row level security;
-- alter table public.orders disable row level security;
