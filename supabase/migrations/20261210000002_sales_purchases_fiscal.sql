-- Fiscal decoupling for sales and purchases.
--
-- Today the store sells with an internal note: fiscal amounts stay at zero.
-- When SIAT billing is activated, the same rows can carry net/IVA/total without
-- changing the checkout flow or rewriting history.

-- ---------------------------------------------------------------------------
-- Sales
-- ---------------------------------------------------------------------------
alter table public.sales
  add column if not exists customer_id uuid references public.customers (id) on delete set null,
  add column if not exists billing_mode public.billing_mode not null default 'INTERNAL_ONLY',
  add column if not exists tipo_comprobante public.comprobante_type not null default 'NOTA_VENTA_INTERNA',
  add column if not exists con_factura boolean not null default false,
  add column if not exists monto_neto numeric(18, 2) not null default 0 check (monto_neto >= 0),
  add column if not exists monto_iva numeric(18, 2) not null default 0 check (monto_iva >= 0),
  add column if not exists monto_total numeric(18, 2) not null default 0 check (monto_total >= 0),
  add column if not exists customer_doc_type text,
  add column if not exists customer_doc_number text,
  add column if not exists customer_name text;

create index if not exists sales_customer_idx on public.sales (customer_id);
create index if not exists sales_comprobante_idx on public.sales (tipo_comprobante, created_at desc);

alter table public.sales
  drop constraint if exists sales_fiscal_consistency;
alter table public.sales
  add constraint sales_fiscal_consistency check (
    (con_factura and tipo_comprobante = 'FACTURA_SIAT')
    or (not con_factura and tipo_comprobante = 'NOTA_VENTA_INTERNA')
  );

alter table public.sales
  drop constraint if exists sales_fiscal_amounts;
alter table public.sales
  add constraint sales_fiscal_amounts check (
    (not con_factura and monto_neto = 0 and monto_iva = 0 and monto_total = 0)
    or (
      con_factura
      and monto_total = monto_neto + monto_iva
      and monto_total = total
    )
  );

-- Per-line fiscal breakdown. Rates are snapshotted so historical invoices do
-- not change when the store updates its IVA rate.
alter table public.sale_items
  add column if not exists iva_rate numeric(5, 4) not null default 0.13
    check (iva_rate >= 0 and iva_rate < 1),
  add column if not exists monto_neto numeric(18, 2) not null default 0 check (monto_neto >= 0),
  add column if not exists monto_iva numeric(18, 2) not null default 0 check (monto_iva >= 0),
  add column if not exists sin_product_code text;

-- ---------------------------------------------------------------------------
-- Purchases
-- ---------------------------------------------------------------------------
-- Whether the purchase order expects a supplier invoice. The actual fiscal
-- amounts are captured on the goods receipt.
alter table public.purchase_orders
  add column if not exists con_factura boolean not null default false;

alter table public.goods_receipts
  add column if not exists con_factura boolean not null default false,
  add column if not exists supplier_invoice_number text,
  add column if not exists monto_neto numeric(18, 2) not null default 0 check (monto_neto >= 0),
  add column if not exists monto_iva numeric(18, 2) not null default 0 check (monto_iva >= 0),
  add column if not exists monto_total numeric(18, 2) not null default 0 check (monto_total >= 0);

alter table public.goods_receipts
  drop constraint if exists goods_receipts_fiscal_amounts;
alter table public.goods_receipts
  add constraint goods_receipts_fiscal_amounts check (
    (not con_factura and monto_neto = 0 and monto_iva = 0 and monto_total = 0)
    or (con_factura and monto_total = monto_neto + monto_iva)
  );

-- Purchase line costs are net of IVA; the header keeps the gross total.
