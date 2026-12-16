-- Storefront payment settings administration and public QR asset bucket.
--
-- F1-03 enabled RLS on storefront_settings with staff-read and ADMIN-write
-- policies, but revoked every table privilege from authenticated. The POS
-- admin panel needs those grants to manage payment methods, bank accounts,
-- pickup address, WhatsApp number and the payment QR URL.
--
-- The payment QR is public by design (it is shown to customers on the order
-- page), so it lives in a public Storage bucket. Writes stay restricted to
-- active ADMIN profiles. Customer payment proofs remain in the private
-- payment-proofs bucket.

begin;

grant select, insert, update on public.storefront_settings to authenticated;

comment on table public.storefront_settings is
  'Storefront key/value settings. Staff may read; active ADMIN may write.';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'storefront-assets',
  'storefront-assets',
  true,
  2097152, -- 2 MB
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- A public bucket serves objects through /object/public without a SELECT
-- policy. The single policy below still restricts authenticated Storage API
-- access (upload, list, replace, delete) to active ADMIN users.
drop policy if exists "admin_manage_storefront_assets" on storage.objects;
create policy "admin_manage_storefront_assets"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'storefront-assets'
    and public.current_user_role() = 'ADMIN'
  )
  with check (
    bucket_id = 'storefront-assets'
    and public.current_user_role() = 'ADMIN'
  );

commit;

-- Rollback:
-- drop policy if exists "admin_manage_storefront_assets" on storage.objects;
-- delete from storage.buckets where id = 'storefront-assets';
-- revoke select, insert, update on public.storefront_settings from authenticated;
