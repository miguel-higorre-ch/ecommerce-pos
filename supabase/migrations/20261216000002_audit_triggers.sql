-- Audit triggers for operational and configuration tables so /admin/audit
-- records user/role changes, storefront settings, catalog updates, sales,
-- cash sessions, purchase orders, and inventory movements.

begin;

-- Internal helper callable only by security-definer triggers.
create or replace function public.write_audit_log(
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_before_data jsonb default null,
  p_after_data jsonb default null,
  p_metadata jsonb default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (
    actor_id,
    actor_role,
    action,
    entity_type,
    entity_id,
    before_data,
    after_data,
    metadata
  )
  values (
    auth.uid(),
    public.current_user_role(),
    p_action,
    p_entity_type,
    p_entity_id,
    p_before_data,
    p_after_data,
    p_metadata
  );
end;
$$;

revoke all on function public.write_audit_log(text, text, text, jsonb, jsonb, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1. profiles
-- ---------------------------------------------------------------------------
create or replace function public.audit_profiles_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.write_audit_log(
      'PROFILE_CREATED',
      'profiles',
      new.id::text,
      null,
      jsonb_build_object(
        'email', new.email,
        'full_name', new.full_name,
        'role', new.role,
        'is_active', new.is_active
      )
    );
    return new;
  end if;

  if (old.role is distinct from new.role)
     or (old.is_active is distinct from new.is_active)
     or (old.full_name is distinct from new.full_name)
     or (old.email is distinct from new.email) then
    perform public.write_audit_log(
      'PROFILE_UPDATED',
      'profiles',
      new.id::text,
      jsonb_build_object(
        'email', old.email,
        'full_name', old.full_name,
        'role', old.role,
        'is_active', old.is_active
      ),
      jsonb_build_object(
        'email', new.email,
        'full_name', new.full_name,
        'role', new.role,
        'is_active', new.is_active
      )
    );
  end if;

  return new;
end;
$$;

drop trigger if exists audit_profiles_change on public.profiles;
create trigger audit_profiles_change
  after insert or update on public.profiles
  for each row
  execute function public.audit_profiles_change();

revoke all on function public.audit_profiles_change() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. storefront_settings
-- ---------------------------------------------------------------------------
create or replace function public.audit_storefront_settings_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.write_audit_log(
      'STOREFRONT_SETTING_CREATED',
      'storefront_settings',
      new.key,
      null,
      to_jsonb(new)
    );
    return new;
  end if;

  if tg_op = 'DELETE' then
    perform public.write_audit_log(
      'STOREFRONT_SETTING_DELETED',
      'storefront_settings',
      old.key,
      to_jsonb(old),
      null
    );
    return old;
  end if;

  if old.value is distinct from new.value then
    perform public.write_audit_log(
      'STOREFRONT_SETTING_UPDATED',
      'storefront_settings',
      new.key,
      to_jsonb(old),
      to_jsonb(new)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists audit_storefront_settings_change on public.storefront_settings;
create trigger audit_storefront_settings_change
  after insert or update or delete on public.storefront_settings
  for each row
  execute function public.audit_storefront_settings_change();

revoke all on function public.audit_storefront_settings_change() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. products
-- ---------------------------------------------------------------------------
create or replace function public.audit_products_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action text;
begin
  if tg_op = 'INSERT' then
    perform public.write_audit_log(
      'PRODUCT_CREATED',
      'products',
      new.id::text,
      null,
      to_jsonb(new)
    );
    return new;
  end if;

  if tg_op = 'DELETE' then
    perform public.write_audit_log(
      'PRODUCT_DELETED',
      'products',
      old.id::text,
      to_jsonb(old),
      null
    );
    return old;
  end if;

  if (to_jsonb(new) - 'updated_at') is distinct from (to_jsonb(old) - 'updated_at') then
    v_action := case
      when (old.sale_price is distinct from new.sale_price)
        or (old.cost_price is distinct from new.cost_price)
      then 'PRODUCT_PRICE_UPDATED'
      else 'PRODUCT_UPDATED'
    end;

    perform public.write_audit_log(
      v_action,
      'products',
      new.id::text,
      to_jsonb(old),
      to_jsonb(new)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists audit_products_change on public.products;
create trigger audit_products_change
  after insert or update or delete on public.products
  for each row
  execute function public.audit_products_change();

revoke all on function public.audit_products_change() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. sales
-- ---------------------------------------------------------------------------
create or replace function public.audit_sales_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action text;
begin
  if tg_op = 'INSERT' then
    perform public.write_audit_log(
      'SALE_CREATED',
      'sales',
      new.id::text,
      null,
      to_jsonb(new)
    );
    return new;
  end if;

  if to_jsonb(new) is distinct from to_jsonb(old) then
    v_action := case
      when old.status is distinct from new.status and new.status = 'VOIDED'
      then 'SALE_VOIDED'
      else 'SALE_UPDATED'
    end;

    perform public.write_audit_log(
      v_action,
      'sales',
      new.id::text,
      to_jsonb(old),
      to_jsonb(new)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists audit_sales_change on public.sales;
create trigger audit_sales_change
  after insert or update on public.sales
  for each row
  execute function public.audit_sales_change();

revoke all on function public.audit_sales_change() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. cash_sessions
-- ---------------------------------------------------------------------------
create or replace function public.audit_cash_sessions_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action text;
begin
  if tg_op = 'INSERT' then
    perform public.write_audit_log(
      'CASH_SESSION_OPENED',
      'cash_sessions',
      new.id::text,
      null,
      to_jsonb(new)
    );
    return new;
  end if;

  if to_jsonb(new) is distinct from to_jsonb(old) then
    v_action := case
      when old.status is distinct from new.status and new.status = 'CLOSED'
      then 'CASH_SESSION_CLOSED'
      else 'CASH_SESSION_UPDATED'
    end;

    perform public.write_audit_log(
      v_action,
      'cash_sessions',
      new.id::text,
      to_jsonb(old),
      to_jsonb(new)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists audit_cash_sessions_change on public.cash_sessions;
create trigger audit_cash_sessions_change
  after insert or update on public.cash_sessions
  for each row
  execute function public.audit_cash_sessions_change();

revoke all on function public.audit_cash_sessions_change() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. purchase_orders
-- ---------------------------------------------------------------------------
create or replace function public.audit_purchase_orders_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action text;
begin
  if tg_op = 'INSERT' then
    perform public.write_audit_log(
      'PURCHASE_ORDER_CREATED',
      'purchase_orders',
      new.id::text,
      null,
      to_jsonb(new)
    );
    return new;
  end if;

  if (to_jsonb(new) - 'updated_at') is distinct from (to_jsonb(old) - 'updated_at') then
    v_action := case
      when old.status is distinct from new.status and new.status = 'SUBMITTED'
      then 'PURCHASE_ORDER_SUBMITTED'
      when old.status is distinct from new.status and new.status in ('PARTIAL', 'RECEIVED')
      then 'PURCHASE_ORDER_RECEIVED'
      when old.status is distinct from new.status and new.status = 'CANCELLED'
      then 'PURCHASE_ORDER_CANCELLED'
      else 'PURCHASE_ORDER_UPDATED'
    end;

    perform public.write_audit_log(
      v_action,
      'purchase_orders',
      new.id::text,
      to_jsonb(old),
      to_jsonb(new)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists audit_purchase_orders_change on public.purchase_orders;
create trigger audit_purchase_orders_change
  after insert or update on public.purchase_orders
  for each row
  execute function public.audit_purchase_orders_change();

revoke all on function public.audit_purchase_orders_change() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. inventory_movements
-- ---------------------------------------------------------------------------
create or replace function public.audit_inventory_movements_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.write_audit_log(
    'INVENTORY_' || new.movement_type::text,
    'inventory_movements',
    new.id::text,
    null,
    to_jsonb(new)
  );
  return new;
end;
$$;

drop trigger if exists audit_inventory_movements_insert on public.inventory_movements;
create trigger audit_inventory_movements_insert
  after insert on public.inventory_movements
  for each row
  execute function public.audit_inventory_movements_insert();

revoke all on function public.audit_inventory_movements_insert() from public, anon, authenticated;

commit;

-- Rollback:
-- drop trigger if exists audit_inventory_movements_insert on public.inventory_movements;
-- drop function if exists public.audit_inventory_movements_insert();
-- drop trigger if exists audit_purchase_orders_change on public.purchase_orders;
-- drop function if exists public.audit_purchase_orders_change();
-- drop trigger if exists audit_cash_sessions_change on public.cash_sessions;
-- drop function if exists public.audit_cash_sessions_change();
-- drop trigger if exists audit_sales_change on public.sales;
-- drop function if exists public.audit_sales_change();
-- drop trigger if exists audit_products_change on public.products;
-- drop function if exists public.audit_products_change();
-- drop trigger if exists audit_storefront_settings_change on public.storefront_settings;
-- drop function if exists public.audit_storefront_settings_change();
-- drop trigger if exists audit_profiles_change on public.profiles;
-- drop function if exists public.audit_profiles_change();
-- drop function if exists public.write_audit_log(text, text, text, jsonb, jsonb, jsonb);
