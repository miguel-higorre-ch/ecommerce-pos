-- F1-15: public checkout settings and payment method persistence.
--
-- The storefront cannot read storefront_settings directly (D-03): anon only has
-- access to public read views and SECURITY DEFINER RPCs. This migration adds a
-- whitelisted view with the two values needed by the guest checkout and extends
-- create_order to persist the selected manual payment method as a pending
-- order_payments row. submit_payment_proof / mark_paid_at_store already update
-- that row, so the chosen provider survives the whole order lifecycle.
--
-- The create_order contract is unchanged for existing callers: payment_method is
-- optional. When omitted, no payment row is created (same behaviour as F1-06).

-- ---------------------------------------------------------------------------
-- 1. Public checkout settings view
--    Only payment methods and the pickup address are exposed. Bank accounts,
--    QR paths and the rest stay behind get_order(payment_instructions).
-- ---------------------------------------------------------------------------
create or replace view public.storefront_checkout_settings
with (security_invoker = false) as
select
  coalesce(
    (select value from public.storefront_settings where key = 'payment_methods_enabled'),
    '[]'::jsonb
  ) as payment_methods_enabled,
  coalesce(
    (select value #>> '{}' from public.storefront_settings where key = 'pickup_address'),
    ''
  ) as pickup_address;

revoke all on public.storefront_checkout_settings from anon, authenticated;
grant select on public.storefront_checkout_settings to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. create_order: accept and validate payment_method
--    The body keeps every F1-06 validation: server-side prices, deterministic
--    FOR UPDATE order, stock reservations, idempotency and rollback.
-- ---------------------------------------------------------------------------
create or replace function public.create_order(
  p_payload jsonb,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order jsonb;
  v_existing_order_id uuid;
  v_existing_public_token uuid;
  v_existing_order_number bigint;
  v_existing_total numeric(12,2);
  v_existing_expires_at timestamptz;

  -- Payload fields
  v_customer_name text;
  v_customer_phone text;
  v_customer_email text;
  v_doc_type text;
  v_doc_number text;
  v_legal_name text;
  v_delivery_method text;
  v_delivery_address text;
  v_payment_method text;
  v_enabled_payment_methods jsonb;
  v_items jsonb;
  v_promotion_code text;
  v_discount_total numeric(12,2) := 0;

  -- Computed values
  v_subtotal numeric(12,2) := 0;
  v_tax_total numeric(12,2) := 0; -- always 0 in Fase 1
  v_total numeric(12,2) := 0;

  -- Config
  v_max_items_per_order int := 50;
  v_order_expiry_hours int := 24;

  -- Loop variables
  v_item record;
  v_product record;
  v_unit record;
  v_available_qty numeric(12,3);
  v_line_total numeric(12,2);
  v_reserved_qty numeric(12,3);
  v_new_order_id uuid;
  v_new_public_token uuid := gen_random_uuid();
  v_new_order_number bigint;
  v_expires_at timestamptz;

  -- Error handling
  v_error_code text;
  v_error_msg text;
begin
  -- -------------------------------------------------------------------------
  -- 1. Idempotency check: if key exists, return existing order
  -- -------------------------------------------------------------------------
  if p_idempotency_key is null or btrim(p_idempotency_key) = '' then
    raise exception 'idempotency_key obligatoria'
      using errcode = '22023';
  end if;

  select id, public_token, order_number, total, expires_at
  into v_existing_order_id, v_existing_public_token, v_existing_order_number, v_existing_total, v_existing_expires_at
  from public.orders
  where idempotency_key = p_idempotency_key;

  if found then
    return jsonb_build_object(
      'order_number', v_existing_order_number,
      'public_token', v_existing_public_token,
      'total', v_existing_total,
      'expires_at', v_existing_expires_at
    );
  end if;

  -- -------------------------------------------------------------------------
  -- 2. Read configuration from storefront_settings
  -- -------------------------------------------------------------------------
  select coalesce((value->>'max_items_per_order')::int, 50)
  into v_max_items_per_order
  from public.storefront_settings
  where key = 'max_items_per_order';

  select coalesce((value->>'order_expiry_hours')::int, 24)
  into v_order_expiry_hours
  from public.storefront_settings
  where key = 'order_expiry_hours';

  -- -------------------------------------------------------------------------
  -- 3. Validate and extract payload
  -- -------------------------------------------------------------------------
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'payload debe ser un objeto JSON'
      using errcode = '22023';
  end if;

  -- Required fields
  v_customer_name := nullif(btrim(coalesce(p_payload->>'customer_name', '')), '');
  v_customer_phone := nullif(btrim(coalesce(p_payload->>'customer_phone', '')), '');
  v_delivery_method := nullif(btrim(coalesce(p_payload->>'delivery_method', '')), '');

  if v_customer_name is null then
    raise exception 'customer_name es obligatorio'
      using errcode = '22023';
  end if;

  if v_customer_phone is null then
    raise exception 'customer_phone es obligatorio'
      using errcode = '22023';
  end if;

  if v_delivery_method not in ('pickup', 'delivery') then
    raise exception 'delivery_method debe ser pickup o delivery'
      using errcode = '22023';
  end if;

  if v_delivery_method = 'delivery' then
    v_delivery_address := nullif(btrim(coalesce(p_payload->>'delivery_address', '')), '');
    if v_delivery_address is null then
      raise exception 'delivery_address es obligatorio para delivery'
        using errcode = '22023';
    end if;
  else
    v_delivery_address := null;
  end if;

  -- Optional fields
  v_customer_email := nullif(btrim(coalesce(p_payload->>'customer_email', '')), '');
  v_doc_type := nullif(btrim(coalesce(p_payload->>'doc_type', '')), '');
  v_doc_number := nullif(btrim(coalesce(p_payload->>'doc_number', '')), '');
  v_legal_name := nullif(btrim(coalesce(p_payload->>'legal_name', '')), '');
  v_promotion_code := nullif(btrim(coalesce(p_payload->>'promotion_code', '')), '');
  v_payment_method := nullif(btrim(coalesce(p_payload->>'payment_method', '')), '');

  if v_doc_type is not null and v_doc_type not in ('CI', 'NIT', 'PASSPORT', 'FOREIGN_ID', 'OTHER') then
    raise exception 'doc_type inválido'
      using errcode = '22023';
  end if;

  -- Payment method must be enabled in storefront_settings. The check is done
  -- server-side so a tampered payload cannot select a disabled method.
  if v_payment_method is not null then
    select value
    into v_enabled_payment_methods
    from public.storefront_settings
    where key = 'payment_methods_enabled';

    if v_enabled_payment_methods is null
       or jsonb_typeof(v_enabled_payment_methods) <> 'array'
       or not (v_enabled_payment_methods ? v_payment_method) then
      raise exception 'payment_method no habilitado: %', v_payment_method
        using errcode = '22023';
    end if;
  end if;

  -- Discount (from client, but validated/ignored server-side; we accept but will validate later)
  if (p_payload->>'discount_total') is not null then
    v_discount_total := round((p_payload->>'discount_total')::numeric, 2);
    if v_discount_total < 0 then
      raise exception 'discount_total no puede ser negativo'
        using errcode = '22023';
    end if;
  end if;

  -- Items array
  v_items := p_payload->'items';
  if v_items is null or jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) = 0 then
    raise exception 'items: debe ser un array no vacío (1..N)'
      using errcode = '22023';
  end if;

  if jsonb_array_length(v_items) > v_max_items_per_order then
    raise exception 'items: excede el máximo de % ítems por pedido', v_max_items_per_order
      using errcode = '22023';
  end if;

  -- Check for duplicate product_id in payload
  if exists (
    select 1
    from jsonb_to_recordset(v_items) as entry(product_id uuid)
    group by entry.product_id
    having count(*) > 1
  ) then
    raise exception 'items: no se puede repetir el mismo producto'
      using errcode = '22023';
  end if;

  -- -------------------------------------------------------------------------
  -- 4. Lock product rows in deterministic order (by product_id) and validate
  --    We use a loop ordered by product_id for a consistent lock order.
  -- -------------------------------------------------------------------------
  for v_item in
    select * from jsonb_to_recordset(v_items) as entry(
      product_id uuid,
      quantity numeric
    )
    order by product_id  -- deterministic order for deadlock prevention
  loop
    -- Validate quantity
    if v_item.product_id is null then
      raise exception 'items: product_id es obligatorio'
        using errcode = '22023';
    end if;

    if v_item.quantity is null or v_item.quantity <= 0 then
      raise exception 'items: quantity debe ser > 0'
        using errcode = '22023';
    end if;

    -- Lock product row (FOR UPDATE) and fetch details
    select p.id, p.sku, p.name, p.sale_price, p.is_active, p.is_published, p.unit_id
    into v_product
    from public.products p
    where p.id = v_item.product_id
    for update;

    if not found then
      raise exception 'producto_no_disponible: producto no encontrado (id: %)', v_item.product_id
        using errcode = '22023';
    end if;

    if not v_product.is_active then
      raise exception 'producto_no_disponible: producto no activo (sku: %)', v_product.sku
        using errcode = '22023';
    end if;

    if not v_product.is_published then
      raise exception 'producto_no_disponible: producto no publicado en la tienda (sku: %)', v_product.sku
        using errcode = '22023';
    end if;

    -- Fetch unit of measure to validate fractional quantities
    select u.id, u.allows_fraction
    into v_unit
    from public.units_of_measure u
    where u.id = v_product.unit_id;

    if not found then
      raise exception 'producto_no_disponible: unidad de medida no encontrada para producto (sku: %)', v_product.sku
        using errcode = '22023';
    end if;

    -- Validate fractional quantity if unit doesn't allow fractions
    if not v_unit.allows_fraction then
      if v_item.quantity != floor(v_item.quantity) then
        raise exception 'items: cantidad fraccionaria no permitida para unidad (sku: %) (producto: %)', v_product.sku, v_product.sku
          using errcode = '22023';
      end if;
    end if;

    -- Calculate available quantity: stock on hand - active reservations
    select coalesce(ib.quantity_on_hand, 0)
    into v_available_qty
    from public.inventory_balances ib
    where ib.product_id = v_product.id;

    select coalesce(sum(sr.quantity), 0)
    into v_reserved_qty
    from public.stock_reservations sr
    where sr.product_id = v_product.id
      and sr.released_at is null;

    v_available_qty := greatest(v_available_qty - v_reserved_qty, 0);

    if v_item.quantity > v_available_qty then
      raise exception 'sin_stock: disponible %, solicitado % (sku: %)', v_available_qty, v_item.quantity, v_product.sku
        using errcode = '22023';
    end if;

    -- Accumulate subtotal using SERVER price (ignore any client-provided price)
    v_line_total := round(v_product.sale_price * v_item.quantity, 2);
    v_subtotal := v_subtotal + v_line_total;
  end loop;

  -- -------------------------------------------------------------------------
  -- 5. Validate discount_total against subtotal (server-side)
  -- -------------------------------------------------------------------------
  if v_discount_total > v_subtotal then
    raise exception 'discount_total no puede superar el subtotal'
      using errcode = '22023';
  end if;

  v_tax_total := 0; -- Fase 1: no IVA
  v_total := round(v_subtotal - v_discount_total + v_tax_total, 2);

  -- -------------------------------------------------------------------------
  -- 6. Create order, order_items, stock_reservations and the selected
  --    payment method in a single transaction.
  -- -------------------------------------------------------------------------
  v_expires_at := now() + (v_order_expiry_hours || ' hours')::interval;

  insert into public.orders (
    idempotency_key,
    customer_name,
    customer_phone,
    customer_email,
    doc_type,
    doc_number,
    legal_name,
    delivery_method,
    delivery_address,
    subtotal,
    discount_total,
    tax_total,
    promotion_code,
    total,
    expires_at,
    payment_status,
    fulfillment_status
  )
  values (
    p_idempotency_key,
    v_customer_name,
    v_customer_phone,
    v_customer_email,
    v_doc_type,
    v_doc_number,
    v_legal_name,
    v_delivery_method,
    v_delivery_address,
    v_subtotal,
    v_discount_total,
    v_tax_total,
    v_promotion_code,
    v_total,
    v_expires_at,
    'pending',
    'new'
  )
  returning id, order_number, public_token
  into v_new_order_id, v_new_order_number, v_new_public_token;

  -- Create order_items and stock_reservations
  for v_item in
    select * from jsonb_to_recordset(v_items) as entry(
      product_id uuid,
      quantity numeric
    )
    order by product_id
  loop
    select p.sku, p.name, p.sale_price
    into v_product
    from public.products p
    where p.id = v_item.product_id;

    v_line_total := round(v_product.sale_price * v_item.quantity, 2);

    insert into public.order_items (
      order_id,
      product_id,
      sku_snapshot,
      name_snapshot,
      quantity,
      unit_price,
      line_total
    )
    values (
      v_new_order_id,
      v_item.product_id,
      v_product.sku,
      v_product.name,
      v_item.quantity,
      v_product.sale_price,
      v_line_total
    );

    insert into public.stock_reservations (
      order_id,
      product_id,
      quantity
    )
    values (
      v_new_order_id,
      v_item.product_id,
      v_item.quantity
    );
  end loop;

  -- Persist the chosen method. submit_payment_proof and mark_paid_at_store
  -- update this pending row instead of guessing a provider later.
  if v_payment_method is not null and v_total > 0 then
    insert into public.order_payments (
      order_id,
      provider,
      amount,
      status
    )
    values (
      v_new_order_id,
      v_payment_method,
      v_total,
      'pending'
    );
  end if;

  -- -------------------------------------------------------------------------
  -- 7. Return result (same contract as F1-06)
  -- -------------------------------------------------------------------------
  return jsonb_build_object(
    'order_number', v_new_order_number,
    'public_token', v_new_public_token,
    'total', v_total,
    'expires_at', v_expires_at
  );

exception
  when unique_violation then
    -- Idempotency race: another transaction inserted the same key.
    select id, public_token, order_number, total, expires_at
    into v_existing_order_id, v_existing_public_token, v_existing_order_number, v_existing_total, v_existing_expires_at
    from public.orders
    where idempotency_key = p_idempotency_key;

    if found then
      return jsonb_build_object(
        'order_number', v_existing_order_number,
        'public_token', v_existing_public_token,
        'total', v_existing_total,
        'expires_at', v_existing_expires_at
      );
    end if;
    raise;
end;
$$;

revoke all on function public.create_order(jsonb, text) from public;
grant execute on function public.create_order(jsonb, text) to anon;
grant execute on function public.create_order(jsonb, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Down migration (rollback) - uncomment to use
-- ---------------------------------------------------------------------------
-- revoke select on public.storefront_checkout_settings from anon, authenticated;
-- drop view if exists public.storefront_checkout_settings;
-- Restaurar la version F1-06 de create_order desde
-- supabase/migrations/20261211000004_create_order_rpc.sql.
