-- Server-side guards and price history for products.

-- INVENTORY_CLERK may edit product details but never cost, sale price, or active flag.
create or replace function public.enforce_product_permissions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_role public.app_role := public.current_user_role();
begin
  -- Service role / migrations have no auth.uid(); allow them.
  if auth.uid() is null then
    return new;
  end if;

  if (new.cost_price is distinct from old.cost_price)
     or (new.sale_price is distinct from old.sale_price) then
    if caller_role is null or caller_role not in ('ADMIN', 'MANAGER') then
      raise exception 'Permiso insuficiente para cambiar precios' using errcode = '42501';
    end if;
  end if;

  if new.is_active is distinct from old.is_active then
    if caller_role is null or caller_role not in ('ADMIN', 'MANAGER') then
      raise exception 'Permiso insuficiente para activar o desactivar productos' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_product_permissions on public.products;
create trigger enforce_product_permissions
  before update on public.products
  for each row
  execute function public.enforce_product_permissions();

create or replace function public.log_product_price_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.cost_price is distinct from old.cost_price)
     or (new.sale_price is distinct from old.sale_price) then
    insert into public.product_price_history (
      product_id,
      old_sale_price,
      new_sale_price,
      old_cost_price,
      new_cost_price,
      changed_by
    )
    values (
      old.id,
      old.sale_price,
      new.sale_price,
      old.cost_price,
      new.cost_price,
      auth.uid()
    );
  end if;
  return new;
end;
$$;

drop trigger if exists log_product_price_change on public.products;
create trigger log_product_price_change
  after update on public.products
  for each row
  execute function public.log_product_price_change();
