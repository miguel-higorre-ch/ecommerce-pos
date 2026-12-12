-- F1-08: convert a paid online order into a real POS sale.
--
-- Sharing decision (D-09): the conversion and the POS checkout must not keep
-- two copies of the sale rules. The transaction is extracted into
-- private.post_sale_core(...), which receives the actor, channel, item prices,
-- discount limit, and cash behavior explicitly.
--   * public.post_sale(...) keeps its exact HTTP/RPC contract and calls the
--     core with catalog prices, the current POS role rules, and cash enabled.
--   * public.convert_order_to_sale(...) calls the same core with the frozen
--     order prices, the storefront discount limits, and cash only for
--     pay_at_store.
-- A Lambda call is not an option: the order, sale, stock movements, and
-- reservations must change in one database transaction, and a Lambda HTTP
-- round-trip cannot participate in that transaction. The Lambda stays a thin
-- wrapper for the POS endpoint.
--
-- Idempotency: orders.sale_id is unique and the sale uses
-- idempotency_key = 'order:<order_id>'. A retry returns the existing sale and
-- never inserts a second sale, stock movement, or payment row.
--
-- Note: the sale core keeps the existing POS fiscal behavior
-- (INTERNAL_ONLY, zero fiscal amounts). SIAT emission is still out of scope.

-- ---------------------------------------------------------------------------
-- 1. Sales channel: distinguish counter sales from online orders.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'sale_channel') then
    create type public.sale_channel as enum ('POS', 'ONLINE');
  end if;
end $$;

alter table public.sales
  add column if not exists channel public.sale_channel not null default 'POS';

comment on column public.sales.channel is
  'Canal de la venta: POS (mostrador) u ONLINE (pedido convertido).';

create index if not exists sales_channel_created_idx
  on public.sales (channel, created_at desc);

-- ---------------------------------------------------------------------------
-- 2. Shared sale core (internal; no grants to anon or authenticated).
--    p_use_catalog_prices = true  -> ignore incoming unit_price, use products.sale_price
--    p_use_catalog_prices = false -> honor the frozen unit_price (online orders)
--    p_max_discount_ratio         -> null = no cap (POS ADMIN), else fraction of subtotal
--    p_allow_discounts            -> CASHIER cannot discount at the POS
--    p_move_cash                  -> only move the drawer for POS or pay_at_store
-- ---------------------------------------------------------------------------
create or replace function private.post_sale_core(
  p_actor_id uuid,
  p_channel public.sale_channel,
  p_idempotency_key text,
  p_items jsonb,
  p_payments jsonb,
  p_discount_total numeric default 0,
  p_notes text default null,
  p_customer_id uuid default null,
  p_customer_snapshot jsonb default null,
  p_use_catalog_prices boolean default true,
  p_require_active_products boolean default true,
  p_max_discount_ratio numeric default null,
  p_allow_discounts boolean default true,
  p_move_cash boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  sale_id uuid;
  existing_id uuid;
  cash_session uuid;
  item record;
  payment record;
  product record;
  customer_row public.customers;
  settings_billing public.billing_mode;
  subtotal numeric(18, 2) := 0;
  discount numeric(18, 2) := 0;
  total numeric(18, 2);
  paid numeric(18, 2) := 0;
  cash_net numeric(18, 2) := 0;
  line_total numeric(18, 2);
  unit_price numeric(18, 2);
  average_cost numeric(18, 6);
  max_discount numeric(18, 2);
  receipt text;
  doc_type text;
  doc_number text;
  customer_name text;
begin
  if p_actor_id is null then
    raise exception 'Sesión requerida' using errcode = '42501';
  end if;

  if p_channel is null then
    raise exception 'El canal de la venta es obligatorio' using errcode = '22023';
  end if;

  select s.billing_mode into settings_billing
  from public.store_settings s
  where s.id = true;

  settings_billing := coalesce(settings_billing, 'INTERNAL_ONLY'::public.billing_mode);

  if settings_billing = 'SIAT' then
    raise exception 'La facturación SIAT está configurada pero el emisor aún no está instalado. Cambie billing_mode a INTERNAL_ONLY o complete el módulo de facturación.'
      using errcode = '22023';
  end if;

  if p_idempotency_key is null or btrim(p_idempotency_key) = '' then
    raise exception 'La clave de idempotencia es obligatoria' using errcode = '22023';
  end if;

  select id into existing_id from public.sales where idempotency_key = p_idempotency_key;
  if found then
    return existing_id;
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La venta debe tener al menos un producto' using errcode = '22023';
  end if;

  if p_payments is null
     or jsonb_typeof(p_payments) <> 'array'
     or jsonb_array_length(p_payments) = 0 then
    raise exception 'La venta debe tener al menos un pago' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_items) as entry(product_id uuid, quantity numeric)
    group by entry.product_id
    having count(*) > 1
  ) then
    raise exception 'No se puede repetir el mismo producto en la venta' using errcode = '22023';
  end if;

  if p_customer_id is not null then
    select * into customer_row
    from public.customers
    where id = p_customer_id
      and is_active = true;

    if not found then
      raise exception 'Cliente no encontrado o inactivo' using errcode = '22023';
    end if;

    doc_type := customer_row.doc_type;
    doc_number := customer_row.doc_number;
    customer_name := customer_row.name;
  elsif p_customer_snapshot is not null then
    doc_type := nullif(btrim(coalesce(p_customer_snapshot ->> 'doc_type', '')), '');
    doc_number := nullif(btrim(coalesce(p_customer_snapshot ->> 'doc_number', '')), '');
    customer_name := nullif(btrim(coalesce(p_customer_snapshot ->> 'name', '')), '');
  end if;

  if doc_type is not null
     and doc_type not in ('CI', 'NIT', 'PASSPORT', 'FOREIGN_ID', 'OTHER') then
    raise exception 'Tipo de documento de cliente inválido' using errcode = '22023';
  end if;

  if p_discount_total is not null then
    discount := round(p_discount_total, 2);
  end if;

  if discount < 0 then
    raise exception 'El descuento no puede ser negativo' using errcode = '22023';
  end if;

  for item in
    select * from jsonb_to_recordset(p_items) as entry(
      product_id uuid,
      quantity numeric,
      unit_price numeric
    )
  loop
    if item.product_id is null or item.quantity is null or item.quantity <= 0 then
      raise exception 'Cantidad inválida en la venta' using errcode = '22023';
    end if;

    select p.id, p.sku, p.name, p.sale_price, p.iva_rate, p.sin_product_code, p.is_active
    into product
    from public.products p
    where p.id = item.product_id;

    if not found or (p_require_active_products and not product.is_active) then
      raise exception 'Producto no disponible para la venta' using errcode = '22023';
    end if;

    if p_use_catalog_prices then
      unit_price := product.sale_price;
    else
      if item.unit_price is null or item.unit_price < 0 then
        raise exception 'Precio congelado inválido en la venta' using errcode = '22023';
      end if;
      unit_price := round(item.unit_price, 2);
    end if;

    subtotal := subtotal + round(unit_price * item.quantity, 2);
  end loop;

  if discount > subtotal then
    raise exception 'El descuento no puede superar el subtotal' using errcode = '22023';
  end if;

  if not p_allow_discounts and discount > 0 then
    raise exception 'El cajero no puede aplicar descuentos' using errcode = '42501';
  end if;

  if p_max_discount_ratio is not null then
    if p_max_discount_ratio < 0 or p_max_discount_ratio > 1 then
      raise exception 'El límite de descuento configurado no es válido' using errcode = '22023';
    end if;

    max_discount := round(subtotal * p_max_discount_ratio, 2);
    if discount > max_discount then
      raise exception 'El descuento supera el límite permitido' using errcode = '42501';
    end if;
  end if;

  total := subtotal - discount;

  for payment in
    select * from jsonb_to_recordset(p_payments) as entry(method text, amount numeric, reference text)
  loop
    if payment.amount is null or payment.amount <= 0 then
      raise exception 'El monto del pago debe ser mayor que cero' using errcode = '22023';
    end if;
    if payment.method is null
       or payment.method not in ('CASH', 'CARD', 'QR', 'TRANSFER') then
      raise exception 'Método de pago inválido' using errcode = '22023';
    end if;
    paid := paid + round(payment.amount, 2);
  end loop;

  if paid < total then
    raise exception 'Los pagos no cubren el total de la venta' using errcode = '22023';
  end if;

  if p_move_cash then
    select id into cash_session
    from public.cash_sessions
    where opened_by = p_actor_id and status = 'OPEN'
    limit 1;
  else
    cash_session := null;
  end if;

  receipt := 'REC-' || lpad(nextval('public.sale_receipt_seq')::text, 6, '0');

  insert into public.sales (
    receipt_number,
    subtotal,
    discount_total,
    total,
    paid_total,
    change_total,
    cashier_id,
    cash_session_id,
    idempotency_key,
    notes,
    customer_id,
    billing_mode,
    tipo_comprobante,
    con_factura,
    monto_neto,
    monto_iva,
    monto_total,
    customer_doc_type,
    customer_doc_number,
    customer_name,
    channel
  )
  values (
    receipt,
    subtotal,
    discount,
    total,
    paid,
    paid - total,
    p_actor_id,
    cash_session,
    p_idempotency_key,
    nullif(btrim(p_notes), ''),
    p_customer_id,
    'INTERNAL_ONLY',
    'NOTA_VENTA_INTERNA',
    false,
    0,
    0,
    0,
    doc_type,
    doc_number,
    customer_name,
    p_channel
  )
  returning id into sale_id;

  for item in
    select * from jsonb_to_recordset(p_items) as entry(
      product_id uuid,
      quantity numeric,
      unit_price numeric
    )
  loop
    select p.id, p.sku, p.name, p.sale_price, p.iva_rate, p.sin_product_code
    into product
    from public.products p
    where p.id = item.product_id;

    if p_use_catalog_prices then
      unit_price := product.sale_price;
    else
      unit_price := round(item.unit_price, 2);
    end if;

    line_total := round(unit_price * item.quantity, 2);

    select b.average_cost into average_cost
    from public.inventory_balances b
    where b.product_id = item.product_id;

    insert into public.sale_items (
      sale_id,
      product_id,
      sku_snapshot,
      name_snapshot,
      unit_price,
      quantity,
      line_total,
      cost_snapshot,
      iva_rate,
      monto_neto,
      monto_iva,
      sin_product_code
    )
    values (
      sale_id,
      item.product_id,
      product.sku,
      product.name,
      unit_price,
      item.quantity,
      line_total,
      coalesce(average_cost, 0),
      product.iva_rate,
      0,
      0,
      product.sin_product_code
    );

    insert into public.inventory_movements (
      product_id,
      movement_type,
      quantity_delta,
      balance_before,
      balance_after,
      reference_type,
      reference_id
    )
    values (
      item.product_id,
      'SALE',
      -item.quantity,
      0,
      0,
      'sale',
      sale_id
    );
  end loop;

  for payment in
    select * from jsonb_to_recordset(p_payments) as entry(method text, amount numeric, reference text)
  loop
    insert into public.sale_payments (sale_id, method, amount, reference)
    values (
      sale_id,
      payment.method::public.payment_method,
      round(payment.amount, 2),
      nullif(btrim(payment.reference), '')
    );

    if payment.method = 'CASH' then
      cash_net := cash_net + round(payment.amount, 2);
    end if;
  end loop;

  -- Change is paid back from the drawer, so only the net cash movement counts.
  cash_net := round(cash_net - (paid - total), 2);

  if cash_session is not null and cash_net <> 0 then
    insert into public.cash_movements (
      session_id,
      movement_type,
      amount,
      reference_type,
      reference_id,
      reason,
      created_by
    )
    values (
      cash_session,
      case
        when cash_net > 0 then 'SALE'::public.cash_movement_type
        else 'REFUND'::public.cash_movement_type
      end,
      cash_net,
      'sale',
      sale_id,
      'Venta ' || receipt,
      p_actor_id
    );
  end if;

  return sale_id;
exception
  when unique_violation then
    select id into existing_id from public.sales where idempotency_key = p_idempotency_key;
    if existing_id is not null then
      return existing_id;
    end if;
    raise;
end;
$$;

revoke all on function private.post_sale_core(
  uuid,
  public.sale_channel,
  text,
  jsonb,
  jsonb,
  numeric,
  text,
  uuid,
  jsonb,
  boolean,
  boolean,
  numeric,
  boolean,
  boolean
) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. POS entry point: same contract as before, now backed by the shared core.
--    ADMIN has no discount cap; MANAGER is capped at 10%; CASHIER cannot
--    discount. Cash behavior is unchanged.
-- ---------------------------------------------------------------------------
create or replace function public.post_sale(
  p_idempotency_key text,
  p_items jsonb,
  p_payments jsonb,
  p_discount_total numeric default 0,
  p_notes text default null,
  p_customer_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller public.app_role := public.current_user_role();
  max_ratio numeric;
begin
  if auth.uid() is null or caller is null then
    raise exception 'Sesión requerida' using errcode = '42501';
  end if;

  if caller not in ('ADMIN', 'MANAGER', 'CASHIER') then
    raise exception 'Permiso insuficiente para registrar ventas' using errcode = '42501';
  end if;

  if caller = 'MANAGER' then
    max_ratio := 0.10;
  end if;

  return private.post_sale_core(
    p_actor_id => auth.uid(),
    p_channel => 'POS'::public.sale_channel,
    p_idempotency_key => p_idempotency_key,
    p_items => p_items,
    p_payments => p_payments,
    p_discount_total => p_discount_total,
    p_notes => p_notes,
    p_customer_id => p_customer_id,
    p_customer_snapshot => null,
    p_use_catalog_prices => true,
    p_require_active_products => true,
    p_max_discount_ratio => max_ratio,
    p_allow_discounts => caller <> 'CASHIER',
    p_move_cash => true
  );
end;
$$;

revoke all on function public.post_sale(text, jsonb, jsonb, numeric, text, uuid) from public;
grant execute on function public.post_sale(text, jsonb, jsonb, numeric, text, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Order -> sale conversion. Internal: no grants to anon or authenticated.
--    The future review_payment / mark_paid_at_store RPCs call it as definer
--    functions, preserving the human review step.
-- ---------------------------------------------------------------------------
create or replace function public.convert_order_to_sale(p_order_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  actor_role public.app_role := public.current_user_role();
  order_row public.orders%rowtype;
  existing_sale uuid;
  items jsonb;
  payments jsonb;
  paid_total numeric(18, 2) := 0;
  line_sum numeric(18, 2) := 0;
  subtotal numeric(18, 2) := 0;
  reserved_qty numeric(12, 3);
  admin_limit numeric;
  max_ratio numeric;
  move_cash boolean := false;
  v_sale_id uuid;
  order_item record;
begin
  if actor_id is null or actor_role is null then
    raise exception 'Sesión requerida' using errcode = '42501';
  end if;

  if actor_role not in ('ADMIN', 'MANAGER', 'CASHIER') then
    raise exception 'Permiso insuficiente para convertir pedidos' using errcode = '42501';
  end if;

  if p_order_id is null then
    raise exception 'order_id es obligatorio' using errcode = '22023';
  end if;

  select * into order_row
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'pedido_no_encontrado: no existe el pedido %', p_order_id
      using errcode = '22023';
  end if;

  -- Idempotent retry: the order already points to its sale.
  if order_row.sale_id is not null then
    return order_row.sale_id;
  end if;

  if order_row.payment_status <> 'paid' then
    raise exception 'pedido_no_pagado: el pedido debe estar pagado para convertirse en venta'
      using errcode = '22023';
  end if;

  if order_row.fulfillment_status = 'cancelled' then
    raise exception 'pedido_cancelado: un pedido cancelado no se puede convertir en venta'
      using errcode = '22023';
  end if;

  -- Defensive: a sale may exist for this order without orders.sale_id having
  -- been updated (for example, manual repair). Never create a second sale.
  select id into existing_sale
  from public.sales
  where idempotency_key = 'order:' || p_order_id::text;

  if found then
    update public.stock_reservations
    set released_at = now()
    where order_id = p_order_id and released_at is null;

    update public.orders
    set sale_id = existing_sale
    where id = p_order_id;

    return existing_sale;
  end if;

  -- Frozen prices and totals come from the order, never from the catalog.
  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'product_id', oi.product_id,
               'quantity', oi.quantity,
               'unit_price', oi.unit_price
             )
             order by oi.product_id
           ),
           '[]'::jsonb
         ),
         coalesce(sum(oi.line_total), 0),
         coalesce(sum(round(oi.unit_price * oi.quantity, 2)), 0)
  into items, line_sum, subtotal
  from public.order_items oi
  where oi.order_id = p_order_id;

  if jsonb_array_length(items) = 0 then
    raise exception 'pedido_sin_items: el pedido no tiene líneas para convertir'
      using errcode = '22023';
  end if;

  if line_sum <> subtotal or subtotal <> order_row.subtotal then
    raise exception 'pedido_inconsistente: el subtotal del pedido no coincide con sus líneas'
      using errcode = '22023';
  end if;

  if order_row.tax_total <> 0 then
    raise exception 'pedido_inconsistente: tax_total debe ser 0 mientras la facturación esté desactivada'
      using errcode = '22023';
  end if;

  if order_row.total <> round(subtotal - order_row.discount_total + order_row.tax_total, 2) then
    raise exception 'pedido_inconsistente: el total del pedido no coincide con subtotal - descuento'
      using errcode = '22023';
  end if;

  -- Reservations must match the order one-to-one before the stock is consumed.
  for order_item in
    select oi.product_id, oi.quantity
    from public.order_items oi
    where oi.order_id = p_order_id
    order by oi.product_id
  loop
    select sr.quantity into reserved_qty
    from public.stock_reservations sr
    where sr.order_id = p_order_id
      and sr.product_id = order_item.product_id
      and sr.released_at is null
    for update;

    if not found or reserved_qty <> order_item.quantity then
      raise exception 'reservas_inconsistentes: el pedido no tiene una reserva activa por cada línea'
        using errcode = '22023';
    end if;
  end loop;

  if exists (
    select 1
    from public.stock_reservations sr
    where sr.order_id = p_order_id
      and sr.released_at is null
      and not exists (
        select 1
        from public.order_items oi
        where oi.order_id = sr.order_id
          and oi.product_id = sr.product_id
      )
  ) then
    raise exception 'reservas_inconsistentes: hay reservas activas que no corresponden a una línea del pedido'
      using errcode = '22023';
  end if;

  -- Only paid payments participate. Phase 1 providers map to the POS enum.
  if exists (
    select 1
    from public.order_payments op
    where op.order_id = p_order_id
      and op.status = 'paid'
      and op.provider not in ('manual_qr', 'manual_transfer', 'pay_at_store')
  ) then
    raise exception 'proveedor_pago_no_soportado: el método de pago del pedido no tiene mapeo a la venta'
      using errcode = '22023';
  end if;

  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'method', case op.provider
                 when 'manual_qr' then 'QR'
                 when 'manual_transfer' then 'TRANSFER'
                 when 'pay_at_store' then 'CASH'
               end,
               'amount', op.amount,
               'reference', coalesce(op.provider_ref, 'Pedido online #' || order_row.order_number::text)
             )
             order by op.created_at, op.id
           ),
           '[]'::jsonb
         ),
         coalesce(sum(op.amount), 0)
  into payments, paid_total
  from public.order_payments op
  where op.order_id = p_order_id
    and op.status = 'paid';

  if jsonb_array_length(payments) = 0 then
    raise exception 'pedido_sin_pagos: el pedido no tiene pagos confirmados'
      using errcode = '22023';
  end if;

  if paid_total <> order_row.total then
    raise exception 'pagos_no_coinciden: los pagos confirmados (%) no cubren el total del pedido (%)',
      paid_total, order_row.total
      using errcode = '22023';
  end if;

  -- The discount was captured when the order was created; the human reviewer
  -- must still be allowed to approve it under the storefront limits.
  if order_row.discount_total > 0 then
    if actor_role = 'CASHIER' then
      raise exception 'El cajero no puede aprobar descuentos del storefront'
        using errcode = '42501';
    elsif actor_role = 'MANAGER' then
      max_ratio := 0.10;
    else
      select (value #>> '{}')::numeric into admin_limit
      from public.storefront_settings
      where key = 'admin_discount_limit';

      admin_limit := coalesce(admin_limit, 0.20);
      if admin_limit < 0 or admin_limit > 1 then
        raise exception 'admin_discount_limit inválido: debe ser una fracción entre 0 y 1'
          using errcode = '22023';
      end if;

      max_ratio := admin_limit;
    end if;
  end if;

  move_cash := exists (
    select 1
    from public.order_payments op
    where op.order_id = p_order_id
      and op.status = 'paid'
      and op.provider = 'pay_at_store'
  );

  v_sale_id := private.post_sale_core(
    p_actor_id => actor_id,
    p_channel => 'ONLINE'::public.sale_channel,
    p_idempotency_key => 'order:' || p_order_id::text,
    p_items => items,
    p_payments => payments,
    p_discount_total => order_row.discount_total,
    p_notes => 'Pedido online #' || order_row.order_number::text,
    p_customer_id => order_row.customer_id,
    p_customer_snapshot => jsonb_build_object(
      'doc_type', order_row.doc_type,
      'doc_number', order_row.doc_number,
      'name', coalesce(order_row.legal_name, order_row.customer_name)
    ),
    p_use_catalog_prices => false,
    p_require_active_products => false,
    p_max_discount_ratio => max_ratio,
    p_allow_discounts => true,
    p_move_cash => move_cash
  );

  update public.stock_reservations
  set released_at = now()
  where order_id = p_order_id and released_at is null;

  update public.orders
  set sale_id = v_sale_id
  where id = p_order_id;

  return v_sale_id;
exception
  when unique_violation then
    -- Concurrent retry: if the sale or the order link was already committed,
    -- return it instead of surfacing a duplicate error.
    select sale_id into existing_sale
    from public.orders
    where id = p_order_id;

    if existing_sale is not null then
      return existing_sale;
    end if;

    select id into existing_sale
    from public.sales
    where idempotency_key = 'order:' || p_order_id::text;

    if existing_sale is not null then
      update public.orders
      set sale_id = existing_sale
      where id = p_order_id;

      update public.stock_reservations
      set released_at = now()
      where order_id = p_order_id and released_at is null;

      return existing_sale;
    end if;

    raise;
end;
$$;

comment on function public.convert_order_to_sale(uuid) is
  'Convierte un pedido pagado en una venta real (canal ONLINE) usando el núcleo compartido post_sale_core. Idempotente por orders.sale_id y sales.idempotency_key = order:<id>. Interna: sin grants a anon ni authenticated.';

revoke all on function public.convert_order_to_sale(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Down migration (rollback) - uncomment to use
-- ---------------------------------------------------------------------------
-- revoke all on function public.convert_order_to_sale(uuid) from public;
-- drop function if exists public.convert_order_to_sale(uuid);
-- drop function if exists private.post_sale_core(uuid, public.sale_channel, text, jsonb, jsonb, numeric, text, uuid, jsonb, boolean, boolean, numeric, boolean, boolean);
-- drop index if exists public.sales_channel_created_idx;
-- alter table public.sales drop column if exists channel;
-- drop type if exists public.sale_channel;
-- Nota: post_sale debe restaurarse desde la migración 20261210000005.
