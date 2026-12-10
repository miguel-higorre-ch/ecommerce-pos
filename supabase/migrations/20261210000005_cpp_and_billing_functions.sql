-- Function updates for CPP precision, kardex costing, fiscal snapshots and the
-- configurable billing guard.
--
-- SIAT emission is intentionally not implemented here yet: the schema and the
-- mode toggle exist, but post_sale refuses to operate in SIAT mode until the
-- billing adapter phase installs the emission path. This prevents a store from
-- "looking" like it is invoicing while producing non-fiscal receipts.

-- ---------------------------------------------------------------------------
-- Kardex trigger: fees the running cost into every movement.
-- ---------------------------------------------------------------------------
create or replace function public.apply_inventory_movement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  current_qty numeric(12, 3);
  current_cost numeric(18, 6);
  new_qty numeric(12, 3);
  caller public.app_role;
  allowed boolean;
begin
  -- Service role, migrations, and seeds have no auth.uid(); allow them.
  if auth.uid() is not null then
    caller := public.current_user_role();
    if new.movement_type in ('SALE', 'RETURN', 'REVERSAL') then
      allowed := caller in ('ADMIN', 'MANAGER', 'CASHIER');
    else
      allowed := caller in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK');
    end if;
    if not coalesce(allowed, false) then
      raise exception 'Permiso insuficiente para registrar movimientos de inventario'
        using errcode = '42501';
    end if;
  end if;

  insert into public.inventory_balances (product_id)
  values (new.product_id)
  on conflict (product_id) do nothing;

  select quantity_on_hand, average_cost
  into current_qty, current_cost
  from public.inventory_balances
  where product_id = new.product_id
  for update;

  new_qty := current_qty + new.quantity_delta;

  if new_qty < 0 then
    raise exception 'Stock insuficiente: disponible %, movimiento %', current_qty, new.quantity_delta
      using errcode = '23514';
  end if;

  new.balance_before := current_qty;
  new.balance_after := new_qty;

  -- The first opening stock can establish the initial CPP cost.
  if new.movement_type = 'OPENING'
     and new.unit_cost is not null
     and current_qty = 0 then
    current_cost := new.unit_cost;
  end if;

  new.unit_cost := coalesce(new.unit_cost, current_cost);
  new.balance_cost := current_cost;
  if new.unit_cost is not null then
    new.total_cost := round(abs(new.quantity_delta) * new.unit_cost, 2);
  end if;

  update public.inventory_balances
  set quantity_on_hand = new_qty,
      average_cost = current_cost,
      updated_at = now()
  where product_id = new.product_id;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Opening stock with an optional initial unit cost.
-- ---------------------------------------------------------------------------
drop function if exists public.record_opening_stock(uuid, numeric, text);

create or replace function public.record_opening_stock(
  p_product_id uuid,
  p_quantity numeric,
  p_reason text default 'Carga inicial',
  p_unit_cost numeric default null
)
returns public.inventory_movements
language plpgsql
security definer
set search_path = public
as $$
declare
  caller public.app_role;
  result public.inventory_movements;
begin
  if auth.uid() is not null then
    caller := public.current_user_role();
    if caller is null or caller not in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK') then
      raise exception 'Permiso insuficiente para registrar stock inicial' using errcode = '42501';
    end if;
  end if;

  if p_quantity is null or p_quantity <= 0 then
    raise exception 'La cantidad inicial debe ser mayor que cero' using errcode = '22023';
  end if;

  if p_unit_cost is not null and p_unit_cost < 0 then
    raise exception 'El costo inicial no puede ser negativo' using errcode = '22023';
  end if;

  if exists (select 1 from public.inventory_movements where product_id = p_product_id) then
    raise exception 'El producto ya tiene movimientos de inventario' using errcode = '22023';
  end if;

  insert into public.inventory_movements (
    product_id,
    movement_type,
    quantity_delta,
    balance_before,
    balance_after,
    reason,
    unit_cost
  )
  values (
    p_product_id,
    'OPENING',
    p_quantity,
    0,
    0,
    coalesce(nullif(btrim(p_reason), ''), 'Carga inicial'),
    p_unit_cost
  )
  returning * into result;

  return result;
end;
$$;

revoke all on function public.record_opening_stock(uuid, numeric, text, numeric) from public;
grant execute on function public.record_opening_stock(uuid, numeric, text, numeric) to authenticated;

-- ---------------------------------------------------------------------------
-- Sale posting: fiscal snapshot + optional customer. Still internal-only.
-- ---------------------------------------------------------------------------
drop function if exists public.post_sale(text, jsonb, jsonb, numeric, text);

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
set search_path = public
as $$
declare
  caller public.app_role := public.current_user_role();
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
  average_cost numeric(18, 6);
  max_discount numeric(18, 2);
  receipt text;
begin
  if auth.uid() is null or caller is null then
    raise exception 'Sesión requerida' using errcode = '42501';
  end if;

  if caller not in ('ADMIN', 'MANAGER', 'CASHIER') then
    raise exception 'Permiso insuficiente para registrar ventas' using errcode = '42501';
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
  end if;

  if p_discount_total is not null then
    discount := round(p_discount_total, 2);
  end if;

  if discount < 0 then
    raise exception 'El descuento no puede ser negativo' using errcode = '22023';
  end if;

  for item in
    select * from jsonb_to_recordset(p_items) as entry(product_id uuid, quantity numeric)
  loop
    if item.product_id is null or item.quantity is null or item.quantity <= 0 then
      raise exception 'Cantidad inválida en la venta' using errcode = '22023';
    end if;

    select p.id, p.sku, p.name, p.sale_price, p.iva_rate, p.sin_product_code, p.is_active
    into product
    from public.products p
    where p.id = item.product_id;

    if not found or not product.is_active then
      raise exception 'Producto no disponible para la venta' using errcode = '22023';
    end if;

    subtotal := subtotal + round(product.sale_price * item.quantity, 2);
  end loop;

  if discount > subtotal then
    raise exception 'El descuento no puede superar el subtotal' using errcode = '22023';
  end if;

  if caller = 'CASHIER' and discount > 0 then
    raise exception 'El cajero no puede aplicar descuentos' using errcode = '42501';
  end if;

  if caller = 'MANAGER' then
    max_discount := round(subtotal * 0.10, 2);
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

  select id into cash_session
  from public.cash_sessions
  where opened_by = auth.uid() and status = 'OPEN'
  limit 1;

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
    customer_name
  )
  values (
    receipt,
    subtotal,
    discount,
    total,
    paid,
    paid - total,
    auth.uid(),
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
    customer_row.doc_type,
    customer_row.doc_number,
    customer_row.name
  )
  returning id into sale_id;

  for item in
    select * from jsonb_to_recordset(p_items) as entry(product_id uuid, quantity numeric)
  loop
    select p.id, p.sku, p.name, p.sale_price, p.iva_rate, p.sin_product_code
    into product
    from public.products p
    where p.id = item.product_id;

    line_total := round(product.sale_price * item.quantity, 2);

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
      product.sale_price,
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
      auth.uid()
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

revoke all on function public.post_sale(text, jsonb, jsonb, numeric, text, uuid) from public;
grant execute on function public.post_sale(text, jsonb, jsonb, numeric, text, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Purchase receiving: keep CPP at 6 decimals and record purchase cost in the
-- kardex.
-- ---------------------------------------------------------------------------
create or replace function public.receive_purchase_order(
  p_order_id uuid,
  p_idempotency_key text,
  p_items jsonb,
  p_supplier_reference text default null,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  caller public.app_role := public.current_user_role();
  order_row public.purchase_orders;
  receipt_id uuid;
  existing_receipt uuid;
  receipt_number text;
  item record;
  order_item public.purchase_order_items;
  remaining numeric(12, 3);
  line_total numeric(18, 2);
  total numeric(18, 2) := 0;
  old_qty numeric(12, 3);
  old_cost numeric(18, 6);
  new_qty numeric(12, 3);
  new_cost numeric(18, 6);
  all_received boolean;
begin
  if auth.uid() is null or caller is null then
    raise exception 'Sesión requerida' using errcode = '42501';
  end if;

  if caller not in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK') then
    raise exception 'Permiso insuficiente para recibir compras' using errcode = '42501';
  end if;

  if p_idempotency_key is null or btrim(p_idempotency_key) = '' then
    raise exception 'La clave de idempotencia es obligatoria' using errcode = '22023';
  end if;

  select id into existing_receipt
  from public.goods_receipts
  where idempotency_key = p_idempotency_key;

  if found then
    return existing_receipt;
  end if;

  select * into order_row
  from public.purchase_orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Orden de compra no encontrada' using errcode = '22023';
  end if;

  if order_row.status not in ('SUBMITTED', 'PARTIAL') then
    raise exception 'La orden no está disponible para recibir' using errcode = '22023';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La recepción debe tener al menos un producto' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_items) as entry(
      purchase_order_item_id uuid,
      quantity numeric,
      unit_cost numeric
    )
    group by entry.purchase_order_item_id
    having count(*) > 1
  ) then
    raise exception 'No se puede repetir la misma línea en la recepción' using errcode = '22023';
  end if;

  receipt_number := 'GR-' || lpad(nextval('public.goods_receipt_seq')::text, 6, '0');

  insert into public.goods_receipts (
    receipt_number,
    purchase_order_id,
    supplier_id,
    supplier_reference,
    notes,
    total_cost,
    received_by,
    idempotency_key
  )
  values (
    receipt_number,
    p_order_id,
    order_row.supplier_id,
    nullif(btrim(p_supplier_reference), ''),
    nullif(btrim(p_notes), ''),
    0,
    auth.uid(),
    btrim(p_idempotency_key)
  )
  returning id into receipt_id;

  for item in
    select * from jsonb_to_recordset(p_items) as entry(
      purchase_order_item_id uuid,
      quantity numeric,
      unit_cost numeric
    )
  loop
    if item.purchase_order_item_id is null
       or item.quantity is null
       or item.quantity <= 0
       or item.unit_cost is null
       or item.unit_cost < 0 then
      raise exception 'Línea de recepción inválida' using errcode = '22023';
    end if;

    select * into order_item
    from public.purchase_order_items
    where id = item.purchase_order_item_id
      and purchase_order_id = p_order_id
    for update;

    if not found then
      raise exception 'Línea de compra no encontrada' using errcode = '22023';
    end if;

    remaining := order_item.quantity_ordered - order_item.quantity_received;

    if item.quantity > remaining then
      raise exception 'La cantidad recibida supera lo pendiente para el producto'
        using errcode = '22023';
    end if;

    line_total := round(item.quantity * item.unit_cost, 2);

    update public.purchase_order_items
    set quantity_received = quantity_received + item.quantity
    where id = order_item.id;

    insert into public.goods_receipt_items (
      receipt_id,
      purchase_order_item_id,
      product_id,
      quantity_received,
      unit_cost,
      line_total
    )
    values (
      receipt_id,
      order_item.id,
      order_item.product_id,
      item.quantity,
      round(item.unit_cost, 6),
      line_total
    );

    insert into public.inventory_balances (product_id)
    values (order_item.product_id)
    on conflict (product_id) do nothing;

    select quantity_on_hand, average_cost into old_qty, old_cost
    from public.inventory_balances
    where product_id = order_item.product_id
    for update;

    new_qty := old_qty + item.quantity;

    if new_qty > 0 then
      new_cost := round((old_qty * old_cost + item.quantity * item.unit_cost) / new_qty, 6);
    else
      new_cost := round(item.unit_cost, 6);
    end if;

    update public.inventory_balances
    set average_cost = new_cost, updated_at = now()
    where product_id = order_item.product_id;

    insert into public.inventory_movements (
      product_id,
      movement_type,
      quantity_delta,
      balance_before,
      balance_after,
      reference_type,
      reference_id,
      reason,
      idempotency_key,
      unit_cost
    )
    values (
      order_item.product_id,
      'PURCHASE',
      item.quantity,
      0,
      0,
      'goods_receipt',
      receipt_id,
      'Recepción ' || receipt_number,
      btrim(p_idempotency_key) || ':' || order_item.id,
      round(item.unit_cost, 6)
    );

    total := total + line_total;
  end loop;

  update public.goods_receipts set total_cost = total where id = receipt_id;

  select bool_and(quantity_received >= quantity_ordered)
  into all_received
  from public.purchase_order_items
  where purchase_order_id = p_order_id;

  update public.purchase_orders
  set status = case
    when coalesce(all_received, false) then 'RECEIVED'::public.po_status
    else 'PARTIAL'::public.po_status
  end
  where id = p_order_id;

  return receipt_id;
exception
  when unique_violation then
    select id into existing_receipt
    from public.goods_receipts
    where idempotency_key = p_idempotency_key;

    if existing_receipt is not null then
      return existing_receipt;
    end if;

    raise;
end;
$$;

revoke all on function public.receive_purchase_order(uuid, text, jsonb, text, text) from public;
grant execute on function public.receive_purchase_order(uuid, text, jsonb, text, text) to authenticated;
