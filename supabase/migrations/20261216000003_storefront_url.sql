-- Add storefront_url to store_settings for POS -> storefront linking
--
-- This allows admins to configure the storefront URL from the POS admin panel.
-- The POS can then link directly to the storefront from navigation or order details.
-- If empty, the POS falls back to VITE_STOREFRONT_URL env var.

begin;

alter table public.store_settings
  add column if not exists storefront_url text
    check (storefront_url = '' or storefront_url ~* '^https?://');

comment on column public.store_settings.storefront_url is
  'URL of the e-commerce storefront. Empty = fallback to VITE_STOREFRONT_URL.';

commit;

-- Rollback:
-- alter table public.store_settings drop column if exists storefront_url;