-- F1-10: expire unpaid orders and release their reservations.

create extension if not exists pg_cron with schema pg_catalog;

grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

create or replace function public.expire_orders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_expired_count integer := 0;
begin
  for v_order_id in
    select o.id
    from public.orders o
    where o.payment_status in ('pending', 'rejected')
      and o.expires_at is not null
      and o.expires_at <= now()
    order by o.expires_at, o.id
    for update of o skip locked
  loop
    update public.orders
    set payment_status = 'expired'
    where id = v_order_id
      and payment_status in ('pending', 'rejected')
      and expires_at <= now();

    if found then
      update public.order_payments
      set status = 'expired'
      where order_id = v_order_id
        and status in ('pending', 'rejected');

      update public.stock_reservations
      set released_at = now()
      where order_id = v_order_id
        and released_at is null;

      v_expired_count := v_expired_count + 1;
    end if;
  end loop;

  return v_expired_count;
end;
$$;

comment on function public.expire_orders() is
  'Marca como expired pedidos pending/rejected vencidos, expira sus pagos y libera sus reservas. Seguro ante concurrencia mediante FOR UPDATE SKIP LOCKED.';

revoke all on function public.expire_orders() from public, anon, authenticated;
grant execute on function public.expire_orders() to postgres;

-- Scheduling the same job name replaces its existing definition, making this
-- migration safe to reapply without creating duplicate jobs.
select cron.schedule(
  'storefront-expire-orders',
  '*/5 * * * *',
  'select public.expire_orders();'
);

-- Rollback (keep pg_cron installed because other jobs may use the extension):
-- select cron.unschedule('storefront-expire-orders');
-- drop function if exists public.expire_orders();
