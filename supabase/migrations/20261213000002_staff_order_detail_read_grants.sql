-- F1-19: the staff order detail needs to read order items. The storefront
-- migration revoked all direct table privileges from authenticated, so the
-- existing order_items_select_staff policy is ineffective without this grant.

begin;

grant select on public.order_items to authenticated;

comment on table public.order_items is
  'Order line items. Authenticated staff may read rows allowed by order_items_select_staff.';

commit;

-- Rollback:
-- revoke select on public.order_items from authenticated;
