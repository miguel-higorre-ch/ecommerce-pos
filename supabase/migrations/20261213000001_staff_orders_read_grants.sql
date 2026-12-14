-- F1-18: allow authenticated staff to read orders through the existing RLS
-- policies. The storefront RLS migration revoked all direct table privileges,
-- so the POS cannot query orders without this explicit SELECT grant.

begin;

grant select on public.orders to authenticated;
grant select on public.order_payments to authenticated;

comment on table public.orders is
  'Customer orders. Authenticated staff may read rows allowed by orders_select_staff.';

comment on table public.order_payments is
  'Order payments. Authenticated staff may read rows allowed by order_payments_select_staff.';

commit;

-- Rollback:
-- revoke select on public.orders from authenticated;
-- revoke select on public.order_payments from authenticated;
