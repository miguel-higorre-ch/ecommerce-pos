-- Purchase order lifecycle and transactional goods receiving.
create or replace function public.create_purchase_order(
  p_supplier_id uuid,
  p_supplier_reference text,
  p_notes text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  caller public.app_role := public.current_user_role();
  order_id uuid;
  order_number text;
  item record;
  product record;
  order_total numeric(12, 2) := 0;
begin
  if auth.uid() is null or caller is null then
    raise exception 'Sesión requerida' using errcode = '42501';
  end if;

  if caller not in ('ADMIN', 'MANAGER') then
    raise exception 'Permiso insuficiente para crear órdenes de compra' using errcode = '42501';
  end if;

  if p_supplier_id is null
     or not exists (select 1 from public.suppliers where id = p_supplier_id) then
    raise exception 'Proveedor inválido' using errcode = '22023';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La orden debe tener al menos un producto' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_items) as entry(
      product_id uuid,
      quantity_ordered numeric,
      unit_cost numeric
    )
    group by entry.product_id
    having count(*) > 1
  ) then
    raise exception 'No se puede repetir el mismo producto en la orden' using errcode = '22023';
  end if;

  order_number := 'PO-' || lpad(nextval('public.purchase_order_seq')::text, 6, '0');

  insert into public.purchase_orders (
    order_number,
    supplier_id,
    supplier_reference,
    notes,
    total,
    created_by
  )
  values (
    order_number,
    p_supplier_id,
    nullif(btrim(p_supplier_reference), ''),
    nullif(btrim(p_notes), ''),
    0,
    auth.uid()
  )
  returning id into order_id;

  for item in
    select * from jsonb_to_recordset(p_items) as entry(
      product_id uuid,
      quantity_ordered numeric,
      unit_cost numeric
    )
  loop
    if item.product_id is null
       or item.quantity_ordered is null
       or item.quantity_ordered <= 0
       or item.unit_cost is null
       or item.unit_cost < 0 then
      raise exception 'Línea de compra inválida' using errcode = '22023';
    end if;

    select p.id, p.is_active into product
    from public.products p
    where p.id = item.product_id;

    if not found or not product.is_active then
      raise exception 'Producto no disponible para compra' using errcode = '22023';
    end if;

    insert into public.purchase_order_items (
      purchase_order_id,
      product_id,
      quantity_ordered,
      unit_cost
    )
    values (order_id, item.product_id, item.quantity_ordered, round(item.unit_cost, 6));

    order_total := order_total + round(item.quantity_ordered * item.unit_cost, 2);
  end loop;

  update public.purchase_orders set total = order_total where id = order_id;

  return order_id;
end;
$$;

create or replace function public.update_purchase_order(
  p_order_id uuid,
  p_supplier_id uuid,
  p_supplier_reference text,
  p_notes text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  caller public.app_role := public.current_user_role();
  order_row public.purchase_orders;
  item record;
  product record;
  order_total numeric(12, 2) := 0;
begin
  if auth.uid() is null or caller is null then
    raise exception 'Sesión requerida' using errcode = '42501';
  end if;

  if caller not in ('ADMIN', 'MANAGER') then
    raise exception 'Permiso insuficiente para editar órdenes de compra' using errcode = '42501';
  end if;

  select * into order_row
  from public.purchase_orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Orden de compra no encontrada' using errcode = '22023';
  end if;

  if order_row.status <> 'DRAFT' then
    raise exception 'Solo se pueden editar órdenes en borrador' using errcode = '22023';
  end if;

  if p_supplier_id is null
     or not exists (select 1 from public.suppliers where id = p_supplier_id) then
    raise exception 'Proveedor inválido' using errcode = '22023';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La orden debe tener al menos un producto' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_items) as entry(
      product_id uuid,
      quantity_ordered numeric,
      unit_cost numeric
    )
    group by entry.product_id
    having count(*) > 1
  ) then
    raise exception 'No se puede repetir el mismo producto en la orden' using errcode = '22023';
  end if;

  delete from public.purchase_order_items where purchase_order_id = p_order_id;

  for item in
    select * from jsonb_to_recordset(p_items) as entry(
      product_id uuid,
      quantity_ordered numeric,
      unit_cost numeric
    )
  loop
    if item.product_id is null
       or item.quantity_ordered is null
       or item.quantity_ordered <= 0
       or item.unit_cost is null
       or item.unit_cost < 0 then
      raise exception 'Línea de compra inválida' using errcode = '22023';
    end if;

    select p.id, p.is_active into product
    from public.products p
    where p.id = item.product_id;

    if not found or not product.is_active then
      raise exception 'Producto no disponible para compra' using errcode = '22023';
    end if;

    insert into public.purchase_order_items (
      purchase_order_id,
      product_id,
      quantity_ordered,
      unit_cost
    )
    values (p_order_id, item.product_id, item.quantity_ordered, round(item.unit_cost, 6));

    order_total := order_total + round(item.quantity_ordered * item.unit_cost, 2);
  end loop;

  update public.purchase_orders
  set
    supplier_id = p_supplier_id,
    supplier_reference = nullif(btrim(p_supplier_reference), ''),
    notes = nullif(btrim(p_notes), ''),
    total = order_total
  where id = p_order_id;

  return p_order_id;
end;
$$;

create or replace function public.submit_purchase_order(p_order_id uuid)
returns public.purchase_orders
language plpgsql
security definer
set search_path = public
as $$
declare
  caller public.app_role := public.current_user_role();
  order_row public.purchase_orders;
begin
  if auth.uid() is null or caller is null then
    raise exception 'Sesión requerida' using errcode = '42501';
  end if;

  if caller not in ('ADMIN', 'MANAGER') then
    raise exception 'Permiso insuficiente para enviar órdenes de compra' using errcode = '42501';
  end if;

  select * into order_row
  from public.purchase_orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Orden de compra no encontrada' using errcode = '22023';
  end if;

  if order_row.status <> 'DRAFT' then
    raise exception 'Solo se pueden enviar órdenes en borrador' using errcode = '22023';
  end if;

  if not exists (select 1 from public.purchase_order_items where purchase_order_id = p_order_id) then
    raise exception 'La orden debe tener al menos un producto' using errcode = '22023';
  end if;

  update public.purchase_orders
  set status = 'SUBMITTED', submitted_at = now()
  where id = p_order_id
  returning * into order_row;

  return order_row;
end;
$$;

create or replace function public.cancel_purchase_order(p_order_id uuid, p_reason text)
returns public.purchase_orders
language plpgsql
security definer
set search_path = public
as $$
declare
  caller public.app_role := public.current_user_role();
  order_row public.purchase_orders;
begin
  if auth.uid() is null or caller is null then
    raise exception 'Sesión requerida' using errcode = '42501';
  end if;

  if caller not in ('ADMIN', 'MANAGER') then
    raise exception 'Permiso insuficiente para cancelar órdenes de compra' using errcode = '42501';
  end if;

  if p_reason is null or btrim(p_reason) = '' then
    raise exception 'El motivo de cancelación es obligatorio' using errcode = '22023';
  end if;

  select * into order_row
  from public.purchase_orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Orden de compra no encontrada' using errcode = '22023';
  end if;

  if order_row.status in ('RECEIVED', 'CANCELLED') then
    raise exception 'La orden no se puede cancelar en su estado actual' using errcode = '22023';
  end if;

  update public.purchase_orders
  set
    status = 'CANCELLED',
    cancelled_at = now(),
    cancelled_by = auth.uid(),
    cancel_reason = btrim(p_reason)
  where id = p_order_id
  returning * into order_row;

  return order_row;
end;
$$;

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
  line_total numeric(12, 2);
  total numeric(12, 2) := 0;
  old_qty numeric(12, 3);
  old_cost numeric(12, 2);
  new_qty numeric(12, 3);
  new_cost numeric(12, 2);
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
      new_cost := round((old_qty * old_cost + item.quantity * item.unit_cost) / new_qty, 2);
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
      idempotency_key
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
      btrim(p_idempotency_key) || ':' || order_item.id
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
