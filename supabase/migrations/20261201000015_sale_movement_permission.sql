-- Allow cashiers to post SALE movements through the post_sale function. Other
-- movement types stay restricted to ADMIN/MANAGER/INVENTORY_CLERK.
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
  allowed boolean;
begin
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
