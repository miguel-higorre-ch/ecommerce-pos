-- Stock count write paths. Counts and their items are read-only for clients;
-- these security-definer functions enforce roles and write atomically.

create or replace function public.create_stock_count(p_notes text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  caller public.app_role := public.current_user_role();
  count_id uuid;
begin
  if caller is null or caller not in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK') then
    raise exception 'Permiso insuficiente para crear conteos' using errcode = '42501';
  end if;

  insert into public.stock_counts (notes)
  values (nullif(btrim(p_notes), ''))
  returning id into count_id;

  insert into public.stock_count_items (count_id, product_id, system_quantity)
  select count_id, p.id, coalesce(b.quantity_on_hand, 0)
  from public.products p
  left join public.inventory_balances b on b.product_id = p.id
  where p.is_active;

  return count_id;
end;
$$;

create or replace function public.save_stock_count_items(p_count_id uuid, p_items jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  caller public.app_role := public.current_user_role();
  count_status public.stock_count_status;
begin
  if caller is null or caller not in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK') then
    raise exception 'Permiso insuficiente para editar conteos' using errcode = '42501';
  end if;

  select status into count_status from public.stock_counts where id = p_count_id for update;
  if count_status is null then
    raise exception 'Conteo no encontrado' using errcode = '22023';
  end if;
  if count_status <> 'DRAFT' then
    raise exception 'El conteo ya no está en borrador' using errcode = '22023';
  end if;

  update public.stock_count_items item
  set counted_quantity = entry.counted_quantity
  from jsonb_to_recordset(coalesce(p_items, '[]'::jsonb))
    as entry(product_id uuid, counted_quantity numeric)
  where item.count_id = p_count_id
    and item.product_id = entry.product_id
    and (entry.counted_quantity is null or entry.counted_quantity >= 0);
end;
$$;

create or replace function public.confirm_stock_count(p_count_id uuid)
returns public.stock_counts
language plpgsql
security definer
set search_path = public
as $$
declare
  caller public.app_role := public.current_user_role();
  count_row public.stock_counts;
  item record;
  current_qty numeric(12, 3);
  delta numeric(12, 3);
  counted integer;
begin
  if caller is null or caller not in ('ADMIN', 'MANAGER', 'INVENTORY_CLERK') then
    raise exception 'Permiso insuficiente para confirmar conteos' using errcode = '42501';
  end if;

  select * into count_row from public.stock_counts where id = p_count_id for update;
  if not found then
    raise exception 'Conteo no encontrado' using errcode = '22023';
  end if;
  if count_row.status <> 'DRAFT' then
    raise exception 'El conteo ya fue procesado' using errcode = '22023';
  end if;

  select count(*) into counted
  from public.stock_count_items
  where count_id = p_count_id and counted_quantity is not null;

  if counted = 0 then
    raise exception 'Registra al menos una cantidad contada' using errcode = '22023';
  end if;

  for item in
    select *
    from public.stock_count_items
    where count_id = p_count_id and counted_quantity is not null
    order by product_id
  loop
    select quantity_on_hand into current_qty
    from public.inventory_balances
    where product_id = item.product_id
    for update;

    delta := item.counted_quantity - current_qty;

    if delta <> 0 then
      insert into public.inventory_movements (
        product_id,
        movement_type,
        quantity_delta,
        balance_before,
        balance_after,
        reference_type,
        reference_id,
        reason
      )
      values (
        item.product_id,
        'ADJUSTMENT',
        delta,
        0,
        0,
        'stock_count',
        p_count_id,
        'Conteo de inventario'
      );
    end if;
  end loop;

  update public.stock_counts
  set status = 'CONFIRMED',
      confirmed_by = auth.uid(),
      confirmed_at = now()
  where id = p_count_id
  returning * into count_row;

  return count_row;
end;
$$;

revoke all on function public.create_stock_count(text) from public;
revoke all on function public.save_stock_count_items(uuid, jsonb) from public;
revoke all on function public.confirm_stock_count(uuid) from public;
grant execute on function public.create_stock_count(text) to authenticated;
grant execute on function public.save_stock_count_items(uuid, jsonb) to authenticated;
grant execute on function public.confirm_stock_count(uuid) to authenticated;
