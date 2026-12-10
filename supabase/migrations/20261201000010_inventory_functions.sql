-- Inventory write paths. Clients never write tables directly: they call these
-- security-definer functions, and the ledger trigger keeps balances atomic.

create or replace function public.apply_inventory_movement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  current_qty numeric(12, 3);
  new_qty numeric(12, 3);
  caller public.app_role;
begin
  -- Service role, migrations, and seeds have no auth.uid(); allow them.
  if auth.uid() is not null then
    caller := public.current_user_role();
    if caller is null or caller not in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK') then
      raise exception 'Permiso insuficiente para registrar movimientos de inventario'
        using errcode = '42501';
    end if;
  end if;

  insert into public.inventory_balances (product_id)
  values (new.product_id)
  on conflict (product_id) do nothing;

  select quantity_on_hand
  into current_qty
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

  update public.inventory_balances
  set quantity_on_hand = new_qty,
      updated_at = now()
  where product_id = new.product_id;

  return new;
end;
$$;

drop trigger if exists apply_inventory_movement on public.inventory_movements;
create trigger apply_inventory_movement
  before insert on public.inventory_movements
  for each row
  execute function public.apply_inventory_movement();

create or replace function public.adjust_inventory_stock(
  p_product_id uuid,
  p_new_quantity numeric,
  p_reason text
)
returns public.inventory_movements
language plpgsql
security definer
set search_path = public
as $$
declare
  caller public.app_role;
  current_qty numeric(12, 3);
  delta numeric(12, 3);
  result public.inventory_movements;
begin
  if auth.uid() is not null then
    caller := public.current_user_role();
    if caller is null or caller not in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK') then
      raise exception 'Permiso insuficiente para ajustar inventario' using errcode = '42501';
    end if;
  end if;

  if p_reason is null or btrim(p_reason) = '' then
    raise exception 'El motivo del ajuste es obligatorio' using errcode = '22023';
  end if;

  if p_new_quantity is null or p_new_quantity < 0 then
    raise exception 'La cantidad no puede ser negativa' using errcode = '22023';
  end if;

  select quantity_on_hand
  into current_qty
  from public.inventory_balances
  where product_id = p_product_id
  for update;

  if current_qty is null then
    raise exception 'Producto no encontrado en inventario' using errcode = '22023';
  end if;

  delta := p_new_quantity - current_qty;

  if delta = 0 then
    raise exception 'La cantidad no cambió' using errcode = '22023';
  end if;

  insert into public.inventory_movements (
    product_id,
    movement_type,
    quantity_delta,
    balance_before,
    balance_after,
    reason
  )
  values (p_product_id, 'ADJUSTMENT', delta, 0, 0, btrim(p_reason))
  returning * into result;

  return result;
end;
$$;

create or replace function public.record_opening_stock(
  p_product_id uuid,
  p_quantity numeric,
  p_reason text default 'Carga inicial'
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

  if exists (select 1 from public.inventory_movements where product_id = p_product_id) then
    raise exception 'El producto ya tiene movimientos de inventario' using errcode = '22023';
  end if;

  insert into public.inventory_movements (
    product_id,
    movement_type,
    quantity_delta,
    balance_before,
    balance_after,
    reason
  )
  values (
    p_product_id,
    'OPENING',
    p_quantity,
    0,
    0,
    coalesce(nullif(btrim(p_reason), ''), 'Carga inicial')
  )
  returning * into result;

  return result;
end;
$$;

revoke all on function public.adjust_inventory_stock(uuid, numeric, text) from public;
revoke all on function public.record_opening_stock(uuid, numeric, text) from public;
revoke all on function public.apply_inventory_movement() from public;
revoke all on function public.create_inventory_balance() from public;
grant execute on function public.adjust_inventory_stock(uuid, numeric, text) to authenticated;
grant execute on function public.record_opening_stock(uuid, numeric, text) to authenticated;
