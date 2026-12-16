-- Persist the tender used when an online order is paid at the store.
alter table public.order_payments
  add column collection_method public.payment_method;

comment on column public.order_payments.collection_method is
  'Tender used by staff to collect a pay_at_store order; CASH, QR, or CARD.';

-- Keep the existing RPC signature compatible for callers that omit the tender.
create or replace function public.mark_paid_at_store(
  p_order_id uuid,
  p_payment_method public.payment_method
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.app_role := public.current_user_role();
  v_order public.orders%rowtype;
  v_payment public.order_payments%rowtype;
  v_sale_id uuid;
  v_temporary_provider_ref text;
begin
  if v_actor is null or v_role is null or v_role not in ('ADMIN', 'MANAGER', 'CASHIER') then
    raise exception 'Permiso insuficiente: solo ADMIN, MANAGER o CASHIER pueden registrar pagos en tienda'
      using errcode = '42501';
  end if;
  if p_order_id is null then
    raise exception 'order_id es obligatorio' using errcode = '22023';
  end if;
  if p_payment_method is null or p_payment_method not in ('CASH', 'QR', 'CARD') then
    raise exception 'metodo_pago_invalido: en tienda se permite efectivo, QR o tarjeta'
      using errcode = '22023';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;
  if not found then
    raise exception 'pedido_no_encontrado: no existe el pedido' using errcode = '22023';
  end if;
  if v_order.fulfillment_status = 'cancelled' or v_order.payment_status in ('cancelled', 'expired') then
    raise exception 'pedido_no_pagable: el pedido está cancelado o vencido' using errcode = '22023';
  end if;
  if v_order.sale_id is not null then
    return v_order.sale_id;
  end if;
  if v_order.payment_status not in ('pending', 'rejected') then
    raise exception 'transicion_pago_invalida: el pedido no está pendiente de cobro en tienda' using errcode = '22023';
  end if;
  if v_order.total <= 0 then
    raise exception 'pago_invalido: el total debe ser mayor que cero' using errcode = '22023';
  end if;

  select * into v_payment
  from public.order_payments
  where order_id = p_order_id
  order by created_at desc, id desc
  limit 1
  for update;

  if found and v_payment.provider <> 'pay_at_store' then
    raise exception 'metodo_pago_invalido: el pedido no está configurado para pago en tienda'
      using errcode = '22023';
  end if;

  if not found then
    insert into public.order_payments (
      order_id, provider, amount, status, reviewed_by, reviewed_at, collection_method
    )
    values (
      p_order_id, 'pay_at_store', v_order.total, 'paid', v_actor, now(), p_payment_method
    )
    returning * into v_payment;
  else
    if v_payment.amount <> v_order.total then
      raise exception 'pago_no_coincide: el monto del pago no coincide con el total del pedido'
        using errcode = '22023';
    end if;
    update public.order_payments
    set status = 'paid',
        reviewed_by = v_actor,
        reviewed_at = now(),
        reject_reason = null,
        collection_method = p_payment_method
    where id = v_payment.id;
  end if;

  update public.orders set payment_status = 'paid' where id = p_order_id;
  insert into public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, before_data, after_data
  )
  values (
    v_actor,
    v_role,
    'ORDER_PAID_AT_STORE',
    'orders',
    p_order_id::text,
    jsonb_build_object('payment_status', v_order.payment_status),
    jsonb_build_object(
      'payment_status', 'paid',
      'payment_id', v_payment.id,
      'collection_method', p_payment_method
    )
  );

  -- convert_order_to_sale already handles the order transaction, reservations,
  -- and cash semantics. For QR/card, temporarily route through its non-cash QR
  -- mapping, then restore the order provider and correct the sale tender before
  -- this transaction commits. The temporary reference is unique and never
  -- leaves this transaction.
  if p_payment_method <> 'CASH' then
    v_temporary_provider_ref := 'store-collection:' || v_payment.id::text;
    update public.order_payments
    set provider = 'manual_qr', provider_ref = v_temporary_provider_ref
    where id = v_payment.id;
  end if;

  v_sale_id := public.convert_order_to_sale(p_order_id);

  if p_payment_method <> 'CASH' then
    update public.sale_payments
    set method = p_payment_method,
        reference = coalesce(v_payment.provider_ref, 'Pedido online #' || v_order.order_number::text)
    where sale_id = v_sale_id;

    update public.order_payments
    set provider = 'pay_at_store', provider_ref = v_payment.provider_ref
    where id = v_payment.id;
  end if;

  return v_sale_id;
end;
$$;

-- Preserve the one-argument RPC contract as cash collection.
create or replace function public.mark_paid_at_store(p_order_id uuid)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select public.mark_paid_at_store(p_order_id, 'CASH'::public.payment_method);
$$;

revoke all on function public.mark_paid_at_store(uuid, public.payment_method) from public, anon, authenticated;
grant execute on function public.mark_paid_at_store(uuid, public.payment_method) to authenticated;
revoke all on function public.mark_paid_at_store(uuid) from public, anon, authenticated;
grant execute on function public.mark_paid_at_store(uuid) to authenticated;

comment on function public.mark_paid_at_store(uuid, public.payment_method) is
  'Registra el método real de cobro al retirar y convierte el pedido en venta atómicamente.';

-- Rollback:
-- revoke all on function public.mark_paid_at_store(uuid, public.payment_method) from public, anon, authenticated;
-- drop function if exists public.mark_paid_at_store(uuid, public.payment_method);
-- create or replace function public.mark_paid_at_store(p_order_id uuid)
-- returns uuid language plpgsql security definer set search_path = '' as $$
-- declare
--   v_actor uuid := auth.uid();
--   v_role public.app_role := public.current_user_role();
--   v_order public.orders%rowtype;
--   v_payment public.order_payments%rowtype;
--   v_sale_id uuid;
-- begin
--   if v_actor is null or v_role is null or v_role not in ('ADMIN', 'MANAGER', 'CASHIER') then
--     raise exception 'Permiso insuficiente: solo ADMIN, MANAGER o CASHIER pueden registrar pagos en tienda'
--       using errcode = '42501';
--   end if;
--   if p_order_id is null then
--     raise exception 'order_id es obligatorio' using errcode = '22023';
--   end if;
--   select * into v_order from public.orders where id = p_order_id for update;
--   if not found then raise exception 'pedido_no_encontrado: no existe el pedido' using errcode = '22023'; end if;
--   if v_order.fulfillment_status = 'cancelled' or v_order.payment_status in ('cancelled', 'expired') then
--     raise exception 'pedido_no_pagable: el pedido está cancelado o vencido' using errcode = '22023';
--   end if;
--   if v_order.sale_id is not null then return v_order.sale_id; end if;
--   if v_order.payment_status not in ('pending', 'rejected') then
--     raise exception 'transicion_pago_invalida: el pedido no está pendiente de cobro en tienda' using errcode = '22023';
--   end if;
--   select * into v_payment from public.order_payments where order_id = p_order_id
--     order by created_at desc, id desc limit 1 for update;
--   if found and v_payment.provider <> 'pay_at_store' then
--     raise exception 'metodo_pago_invalido: el pedido no está configurado para pago en tienda' using errcode = '22023';
--   end if;
--   if not found then
--     if v_order.total <= 0 then raise exception 'pago_invalido: el total debe ser mayor que cero para registrar efectivo' using errcode = '22023'; end if;
--     insert into public.order_payments (order_id, provider, amount, status, reviewed_by, reviewed_at)
--       values (p_order_id, 'pay_at_store', v_order.total, 'paid', v_actor, now()) returning * into v_payment;
--   else
--     if v_payment.amount <> v_order.total then
--       raise exception 'pago_no_coincide: el monto del pago no coincide con el total del pedido' using errcode = '22023';
--     end if;
--     update public.order_payments set status = 'paid', reviewed_by = v_actor, reviewed_at = now(), reject_reason = null
--       where id = v_payment.id;
--   end if;
--   update public.orders set payment_status = 'paid' where id = p_order_id;
--   insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, before_data, after_data)
--     values (v_actor, v_role, 'ORDER_PAID_AT_STORE', 'orders', p_order_id::text,
--       jsonb_build_object('payment_status', v_order.payment_status),
--       jsonb_build_object('payment_status', 'paid', 'payment_id', v_payment.id));
--   v_sale_id := public.convert_order_to_sale(p_order_id);
--   return v_sale_id;
-- end;
-- $$;
-- alter table public.order_payments drop column if exists collection_method;
