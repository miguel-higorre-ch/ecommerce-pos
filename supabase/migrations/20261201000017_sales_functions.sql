-- Atomic sale posting. This is the authoritative transaction boundary: prices,
-- stock checks, cost snapshots, receipt numbering, and payments all happen here.
create or replace function public.post_sale(
  p_idempotency_key text,
  p_items jsonb,
  p_payments jsonb,
  p_discount_total numeric default 0,
  p_notes text default null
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
  item record;
  payment record;
  product record;
  subtotal numeric(12, 2) := 0;
  discount numeric(12, 2) := 0;
  total numeric(12, 2);
  paid numeric(12, 2) := 0;
  line_total numeric(12, 2);
  average_cost numeric(12, 2);
  max_discount numeric(12, 2);
  receipt text;
begin
  if auth.uid() is null or caller is null then
    raise exception 'Sesión requerida' using errcode = '42501';
  end if;

  if caller not in ('ADMIN', 'MANAGER', 'CASHIER') then
    raise exception 'Permiso insuficiente para registrar ventas' using errcode = '42501';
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

    select p.id, p.sku, p.name, p.sale_price, p.is_active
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

  receipt := 'REC-' || lpad(nextval('public.sale_receipt_seq')::text, 6, '0');

  insert into public.sales (
    receipt_number,
    subtotal,
    discount_total,
    total,
    paid_total,
    change_total,
    cashier_id,
    idempotency_key,
    notes
  )
  values (
    receipt,
    subtotal,
    discount,
    total,
    paid,
    paid - total,
    auth.uid(),
    p_idempotency_key,
    nullif(btrim(p_notes), '')
  )
  returning id into sale_id;

  for item in
    select * from jsonb_to_recordset(p_items) as entry(product_id uuid, quantity numeric)
  loop
    select p.id, p.sku, p.name, p.sale_price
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
      cost_snapshot
    )
    values (
      sale_id,
      item.product_id,
      product.sku,
      product.name,
      product.sale_price,
      item.quantity,
      line_total,
      coalesce(average_cost, 0)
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
  end loop;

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

revoke all on function public.post_sale(text, jsonb, jsonb, numeric, text) from public;
grant execute on function public.post_sale(text, jsonb, jsonb, numeric, text) to authenticated;
