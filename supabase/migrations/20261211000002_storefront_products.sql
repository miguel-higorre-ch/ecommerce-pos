-- F1-02: storefront publication flag and public catalog view.
--
-- Security choice: owner-privileged view (security_invoker = false), NOT
-- security_invoker. The view owner reads products, inventory_balances, and
-- stock_reservations; `anon` receives SELECT only on the view and keeps zero
-- grants on the base tables. With security_invoker, anon would need direct
-- grants plus RLS policies on every base table, widening the public surface
-- for no benefit. The view is the public contract (plan section 5.4 / D-03).
--
-- Availability is eventually consistent: create_order must revalidate stock
-- inside its transaction instead of trusting this view.

-- ---------------------------------------------------------------------------
-- Publication flag: is_active means sellable in the POS; is_published means
-- visible in the storefront. A product must satisfy both to appear.
-- ---------------------------------------------------------------------------
alter table public.products
  add column if not exists is_published boolean not null default false;

comment on column public.products.is_published is
  'Publicado en la tienda online. Independiente de is_active (vendible en POS).';

create index if not exists products_published_idx
  on public.products (is_published)
  where is_published;

-- ---------------------------------------------------------------------------
-- Public catalog view
-- ---------------------------------------------------------------------------
-- Only public catalog fields. Never expose cost_price, average_cost,
-- minimum_stock, created_by, or internal ids beyond the product id.
create or replace view public.storefront_products
with (security_invoker = false)
as
select
  p.id,
  p.sku,
  p.name,
  p.description,
  p.sale_price,
  p.image_blob_url,
  c.name as category_name,
  b.name as brand_name,
  u.abbreviation as unit_abbreviation,
  u.allows_fraction,
  greatest(
    0,
    coalesce(ib.quantity_on_hand, 0) - coalesce(r.reserved_quantity, 0)
  ) as available_qty
from public.products p
left join public.categories c on c.id = p.category_id
left join public.brands b on b.id = p.brand_id
join public.units_of_measure u on u.id = p.unit_id
left join public.inventory_balances ib on ib.product_id = p.id
left join (
  select product_id, sum(quantity) as reserved_quantity
  from public.stock_reservations
  where released_at is null
  group by product_id
) r on r.product_id = p.id
where p.is_active and p.is_published;

comment on view public.storefront_products is
  'Vista pública de catálogo (solo lectura). available_qty = stock en mano - reservas activas, con piso en 0.';

comment on column public.storefront_products.available_qty is
  'Disponible eventualmente consistente; el checkout debe revalidar dentro de la transacción.';

-- Minimum grants: anon reads the view only. The base tables stay closed.
revoke all on public.storefront_products from public, anon, authenticated;
grant select on public.storefront_products to anon;

-- F1-01 created stock_reservations with default grants. The view runs with the
-- owner's privileges, so anon must not be able to bypass it and read raw
-- reservations directly. F1-03 completes the staff RLS/grants for the new
-- storefront tables.
revoke all on public.stock_reservations from anon;

-- ---------------------------------------------------------------------------
-- Down migration (rollback) - uncomment to use
-- ---------------------------------------------------------------------------
-- drop view if exists public.storefront_products;
-- drop index if exists public.products_published_idx;
-- alter table public.products drop column if exists is_published;
-- Nota: la revocación de anon sobre stock_reservations es intencional y no se revierte.
