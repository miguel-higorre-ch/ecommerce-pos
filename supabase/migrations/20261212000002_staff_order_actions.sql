-- F1-09: staff-only order actions and validated state transitions.

create or replace function public.review_payment(
  p_order_id uuid,
  p_approve boolean,
  p_reason text default null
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
begin
  if v_actor is null or v_role is null or v_role not in ('ADMIN', 'MANAGER', 'CASHIER') then
    raise exception 'Permiso insuficiente: solo ADMIN, MANAGER o CASHIER pueden revisar pagos'
      using errcode = '42501';
  end if;
  if p_order_id is null or p_approve is null then
    raise exception 'order_id y approve son obligatorios' using errcode = '22023';
  end if;
  if not p_approve and nullif(btrim(p_reason), '') is null then
    raise exception 'Debe indicar el motivo del rechazo' using errcode = '22023';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'pedido_no_encontrado: no existe el pedido' using errcode = '22023';
  end if;
  if v_order.fulfillment_status = 'cancelled' or v_order.payment_status in ('cancelled', 'expired') then
    raise exception 'pedido_no_revisable: el pedido está cancelado o vencido' using errcode = '22023';
  end if;

  if p_approve and v_order.payment_status = 'paid' then
    if v_order.sale_id is null then
      raise exception 'pedido_inconsistente: pago marcado como pagado sin venta' using errcode = '22023';
    end if;
    return v_order.sale_id;
  end if;
  if v_order.payment_status <> 'proof_submitted' then
    raise exception 'transicion_pago_invalida: solo se revisan comprobantes enviados' using errcode = '22023';
  end if;

  select * into v_payment
  from public.order_payments
  where order_id = p_order_id and status = 'proof_submitted'
  order by created_at desc, id desc
  limit 1
  for update;
  if not found then
    raise exception 'pago_no_encontrado: no hay un comprobante pendiente de revisión' using errcode = '22023';
  end if;
  if v_payment.provider not in ('manual_qr', 'manual_transfer') then
    raise exception 'proveedor_pago_no_soportado: este pago no usa revisión de comprobante' using errcode = '22023';
  end if;

  if p_approve then
    update public.order_payments
    set status = 'paid', reviewed_by = v_actor, reviewed_at = now(), reject_reason = null
    where id = v_payment.id;
    update public.orders set payment_status = 'paid' where id = p_order_id;
    insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, before_data, after_data)
    values (v_actor, v_role, 'ORDER_PAYMENT_APPROVED', 'orders', p_order_id::text,
      jsonb_build_object('payment_status', v_order.payment_status),
      jsonb_build_object('payment_status', 'paid', 'payment_id', v_payment.id));
    v_sale_id := public.convert_order_to_sale(p_order_id);
    return v_sale_id;
  end if;

  update public.order_payments
  set status = 'rejected', reviewed_by = v_actor, reviewed_at = now(), reject_reason = btrim(p_reason)
  where id = v_payment.id;
  update public.orders set payment_status = 'rejected' where id = p_order_id;
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, before_data, after_data)
  values (v_actor, v_role, 'ORDER_PAYMENT_REJECTED', 'orders', p_order_id::text,
    jsonb_build_object('payment_status', v_order.payment_status),
    jsonb_build_object('payment_status', 'rejected', 'payment_id', v_payment.id, 'reason', btrim(p_reason)));
  return null;
end;
$$;

create or replace function public.mark_paid_at_store(p_order_id uuid)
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
begin
  if v_actor is null or v_role is null or v_role not in ('ADMIN', 'MANAGER', 'CASHIER') then
    raise exception 'Permiso insuficiente: solo ADMIN, MANAGER o CASHIER pueden registrar pagos en tienda'
      using errcode = '42501';
  end if;
  if p_order_id is null then
    raise exception 'order_id es obligatorio' using errcode = '22023';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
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

  select * into v_payment from public.order_payments
  where order_id = p_order_id
  order by created_at desc, id desc limit 1 for update;
  if found and v_payment.provider <> 'pay_at_store' then
    raise exception 'metodo_pago_invalido: el pedido no está configurado para pago en tienda' using errcode = '22023';
  end if;
  if not found then
    if v_order.total <= 0 then
      raise exception 'pago_invalido: el total debe ser mayor que cero para registrar efectivo' using errcode = '22023';
    end if;
    insert into public.order_payments (order_id, provider, amount, status, reviewed_by, reviewed_at)
    values (p_order_id, 'pay_at_store', v_order.total, 'paid', v_actor, now())
    returning * into v_payment;
  else
    if v_payment.amount <> v_order.total then
      raise exception 'pago_no_coincide: el monto del pago no coincide con el total del pedido' using errcode = '22023';
    end if;
    update public.order_payments
    set status = 'paid', reviewed_by = v_actor, reviewed_at = now(), reject_reason = null
    where id = v_payment.id;
  end if;

  update public.orders set payment_status = 'paid' where id = p_order_id;
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, before_data, after_data)
  values (v_actor, v_role, 'ORDER_PAID_AT_STORE', 'orders', p_order_id::text,
    jsonb_build_object('payment_status', v_order.payment_status),
    jsonb_build_object('payment_status', 'paid', 'payment_id', v_payment.id));
  v_sale_id := public.convert_order_to_sale(p_order_id);
  return v_sale_id;
end;
$$;

create or replace function public.update_fulfillment(p_order_id uuid, p_new_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.app_role := public.current_user_role();
  v_order public.orders%rowtype;
  v_allowed boolean := false;
begin
  if auth.uid() is null or v_role is null or v_role not in ('ADMIN', 'MANAGER', 'CASHIER') then
    raise exception 'Permiso insuficiente: solo ADMIN, MANAGER o CASHIER pueden actualizar pedidos'
      using errcode = '42501';
  end if;
  if p_order_id is null or p_new_status is null then
    raise exception 'order_id y new_status son obligatorios' using errcode = '22023';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'pedido_no_encontrado: no existe el pedido' using errcode = '22023';
  end if;
  if (v_order.fulfillment_status, p_new_status) in (
    ('new', 'preparing'), ('preparing', 'ready_for_pickup'), ('preparing', 'shipped'),
    ('ready_for_pickup', 'completed'), ('shipped', 'completed')
  ) then
    v_allowed := true;
  end if;
  if not v_allowed then
    raise exception 'transicion_entrega_invalida: % no puede cambiar a %', v_order.fulfillment_status, p_new_status
      using errcode = '22023';
  end if;
  if p_new_status = 'preparing' and v_order.payment_status <> 'paid'
     and not exists (
       select 1 from public.order_payments op
       where op.order_id = p_order_id and op.provider = 'pay_at_store'
         and op.status in ('pending', 'paid')
     ) then
    raise exception 'pago_requerido: solo se prepara un pedido pagado o configurado para pagar en tienda'
      using errcode = '22023';
  end if;
  update public.orders set fulfillment_status = p_new_status where id = p_order_id;
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, before_data, after_data)
  values (auth.uid(), v_role, 'ORDER_FULFILLMENT_UPDATED', 'orders', p_order_id::text,
    jsonb_build_object('fulfillment_status', v_order.fulfillment_status),
    jsonb_build_object('fulfillment_status', p_new_status));
end;
$$;

create or replace function public.cancel_order(p_order_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.app_role := public.current_user_role();
  v_order public.orders%rowtype;
begin
  if auth.uid() is null or v_role is null or v_role not in ('ADMIN', 'MANAGER', 'CASHIER') then
    raise exception 'Permiso insuficiente: solo ADMIN, MANAGER o CASHIER pueden cancelar pedidos'
      using errcode = '42501';
  end if;
  if p_order_id is null or nullif(btrim(p_reason), '') is null then
    raise exception 'order_id y motivo de cancelación son obligatorios' using errcode = '22023';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'pedido_no_encontrado: no existe el pedido' using errcode = '22023';
  end if;
  if v_order.sale_id is not null or v_order.payment_status = 'paid' then
    raise exception 'pedido_ya_pagado: una venta pagada no se puede cancelar desde esta función' using errcode = '22023';
  end if;
  if v_order.fulfillment_status = 'cancelled' then
    return;
  end if;
  update public.orders
  set payment_status = 'cancelled', fulfillment_status = 'cancelled'
  where id = p_order_id;
  update public.order_payments
  set status = 'cancelled'
  where order_id = p_order_id and status in ('pending', 'proof_submitted', 'rejected');
  update public.stock_reservations
  set released_at = now()
  where order_id = p_order_id and released_at is null;
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, before_data, after_data, metadata)
  values (auth.uid(), v_role, 'ORDER_CANCELLED', 'orders', p_order_id::text,
    jsonb_build_object('payment_status', v_order.payment_status, 'fulfillment_status', v_order.fulfillment_status),
    jsonb_build_object('payment_status', 'cancelled', 'fulfillment_status', 'cancelled'),
    jsonb_build_object('reason', btrim(p_reason)));
end;
$$;

revoke all on function public.review_payment(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.mark_paid_at_store(uuid) from public, anon, authenticated;
revoke all on function public.update_fulfillment(uuid, text) from public, anon, authenticated;
revoke all on function public.cancel_order(uuid, text) from public, anon, authenticated;
grant execute on function public.review_payment(uuid, boolean, text) to authenticated;
grant execute on function public.mark_paid_at_store(uuid) to authenticated;
grant execute on function public.update_fulfillment(uuid, text) to authenticated;
grant execute on function public.cancel_order(uuid, text) to authenticated;

comment on function public.review_payment(uuid, boolean, text) is 'Revisa comprobantes manuales y convierte el pedido aprobado en venta de forma atómica.';
comment on function public.mark_paid_at_store(uuid) is 'Registra el cobro en tienda y convierte el pedido en venta de forma atómica.';
comment on function public.update_fulfillment(uuid, text) is 'Actualiza fulfillment_status validando la máquina de estados F1.';
comment on function public.cancel_order(uuid, text) is 'Cancela un pedido no pagado y libera sus reservas activas.';

-- Rollback:
-- drop function if exists public.cancel_order(uuid, text);
-- drop function if exists public.update_fulfillment(uuid, text);
-- drop function if exists public.mark_paid_at_store(uuid);
-- drop function if exists public.review_payment(uuid, boolean, text);
