-- F1-07: public order lookup and payment proof upload.
--
-- Security model:
--   * anon has no direct access to orders/order_items/order_payments. It only
--     executes get_order, create_proof_upload, and submit_payment_proof.
--   * The functions are SECURITY DEFINER with an empty search_path and validate
--     the bearer public_token on every call.
--   * create_proof_upload issues one non-guessable path per order and keeps it
--     in payment_proof_uploads (internal table, no anon grants). The client
--     asks Storage for the signed upload URL; the Storage INSERT policy only
--     accepts paths that are currently active in that table.
--   * The database does not sign Storage URLs: that would require the project
--     JWT secret inside Postgres. Storage's createSignedUploadUrl does it with
--     the caller's anon JWT and the policy below.
--
-- Path lifetime: 30 minutes. Calling create_proof_upload again invalidates the
-- previous unconsumed path for the same order. Only the latest path can be
-- submitted. Signed URLs already issued by Storage cannot be revoked, but an
-- upload to an old path cannot be attached to an order.

-- ---------------------------------------------------------------------------
-- 1. Internal table: issued payment proof paths
-- ---------------------------------------------------------------------------
create table if not exists public.payment_proof_uploads (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  path text not null unique,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists payment_proof_uploads_order_idx
  on public.payment_proof_uploads (order_id, created_at desc);

create index if not exists payment_proof_uploads_active_idx
  on public.payment_proof_uploads (path)
  where consumed_at is null;

alter table public.payment_proof_uploads enable row level security;
alter table public.payment_proof_uploads force row level security;

revoke all on public.payment_proof_uploads from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Storage policy helper
--    Lives in the private schema so PostgREST does not expose it as an RPC.
--    anon needs execute only because the storage.objects policy runs as anon.
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon;

create or replace function private.can_upload_payment_proof(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.payment_proof_uploads u
    join public.orders o on o.id = u.order_id
    where u.path = p_path
      and u.consumed_at is null
      and u.expires_at > now()
      and o.payment_status in ('pending', 'rejected')
      and o.fulfillment_status <> 'cancelled'
      and o.sale_id is null
      and (o.expires_at is null or o.expires_at > now())
      and not exists (
        select 1
        from public.order_payments op
        where op.order_id = o.id
          and op.status in ('paid', 'proof_submitted')
      )
  );
$$;

revoke all on function private.can_upload_payment_proof(text) from public;
grant execute on function private.can_upload_payment_proof(text) to anon;

-- Storage checks this INSERT policy when createSignedUploadUrl is called.
-- The signed URL itself bypasses RLS after it is issued.
drop policy if exists "anon_sign_payment_proofs" on storage.objects;
create policy "anon_sign_payment_proofs"
  on storage.objects
  for insert
  to anon
  with check (
    bucket_id = 'payment-proofs'
    and private.can_upload_payment_proof(name)
  );

-- ---------------------------------------------------------------------------
-- 3. get_order(public_token)
--    Returns only customer-facing data. Internal ids, customer_id, sale_id,
--    idempotency_key, payment ids, reviewed_by/reviewed_at, and provider_ref
--    are deliberately excluded.
-- ---------------------------------------------------------------------------
create or replace function public.get_order(p_public_token uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_items jsonb;
  v_payment jsonb;
begin
  if p_public_token is null then
    return null;
  end if;

  select *
  into v_order
  from public.orders o
  where o.public_token = p_public_token;

  if not found then
    return null;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'product_id', oi.product_id,
        'sku', oi.sku_snapshot,
        'name', oi.name_snapshot,
        'quantity', oi.quantity,
        'unit_price', oi.unit_price,
        'line_total', oi.line_total
      )
      order by oi.name_snapshot, oi.id
    ),
    '[]'::jsonb
  )
  into v_items
  from public.order_items oi
  where oi.order_id = v_order.id;

  select jsonb_build_object(
    'status', op.status,
    'provider', op.provider,
    'amount', op.amount,
    'reject_reason', op.reject_reason,
    'created_at', op.created_at
  )
  into v_payment
  from public.order_payments op
  where op.order_id = v_order.id
  order by op.created_at desc, op.id desc
  limit 1;

  return jsonb_build_object(
    'order_number', v_order.order_number,
    'payment_status', v_order.payment_status,
    'fulfillment_status', v_order.fulfillment_status,
    'delivery_method', v_order.delivery_method,
    'delivery_address', v_order.delivery_address,
    'customer_name', v_order.customer_name,
    'customer_phone', v_order.customer_phone,
    'customer_email', v_order.customer_email,
    'doc_type', v_order.doc_type,
    'doc_number', v_order.doc_number,
    'legal_name', v_order.legal_name,
    'subtotal', v_order.subtotal,
    'discount_total', v_order.discount_total,
    'tax_total', v_order.tax_total,
    'promotion_code', v_order.promotion_code,
    'total', v_order.total,
    'expires_at', v_order.expires_at,
    'created_at', v_order.created_at,
    'updated_at', v_order.updated_at,
    'is_expired', (
      v_order.payment_status = 'expired'
      or (
        v_order.payment_status in ('pending', 'rejected')
        and v_order.expires_at is not null
        and v_order.expires_at <= now()
      )
    ),
    'can_submit_proof', (
      v_order.payment_status in ('pending', 'rejected')
      and v_order.fulfillment_status <> 'cancelled'
      and v_order.sale_id is null
      and (v_order.expires_at is null or v_order.expires_at > now())
      and not exists (
        select 1
        from public.order_payments op
        where op.order_id = v_order.id
          and op.status in ('paid', 'proof_submitted')
      )
    ),
    'items', v_items,
    'payment', v_payment,
    'payment_instructions', jsonb_build_object(
      'methods', coalesce(
        (select value from public.storefront_settings where key = 'payment_methods_enabled'),
        '[]'::jsonb
      ),
      'bank_accounts', coalesce(
        (select value from public.storefront_settings where key = 'bank_accounts'),
        '[]'::jsonb
      ),
      'qr_image_path', coalesce(
        (select value #>> '{}' from public.storefront_settings where key = 'qr_image_path'),
        ''
      ),
      'pickup_address', coalesce(
        (select value #>> '{}' from public.storefront_settings where key = 'pickup_address'),
        ''
      ),
      'whatsapp_number', coalesce(
        (select value #>> '{}' from public.storefront_settings where key = 'whatsapp_number'),
        ''
      )
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. create_proof_upload(public_token)
--    Returns NULL for an unknown token or for an order that cannot receive a
--    proof (paid, proof_submitted, expired, cancelled, sold, or zero total).
--    Returning NULL for all of them avoids token-existence probing.
-- ---------------------------------------------------------------------------
create or replace function public.create_proof_upload(p_public_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_path text;
  v_expires_at timestamptz := now() + interval '30 minutes';
  v_headers jsonb;
  v_proto text;
  v_host text;
  v_port text;
  v_base_url text;
  v_upload_endpoint text;
begin
  if p_public_token is null then
    return null;
  end if;

  select *
  into v_order
  from public.orders o
  where o.public_token = p_public_token
  for update;

  if not found then
    return null;
  end if;

  if v_order.payment_status not in ('pending', 'rejected')
     or v_order.fulfillment_status = 'cancelled'
     or v_order.sale_id is not null
     or (v_order.expires_at is not null and v_order.expires_at <= now())
     or v_order.total <= 0 then
    return null;
  end if;

  if exists (
    select 1
    from public.order_payments op
    where op.order_id = v_order.id
      and op.status in ('paid', 'proof_submitted')
  ) then
    return null;
  end if;

  -- Only the newest unconsumed path stays valid.
  delete from public.payment_proof_uploads u
  where u.order_id = v_order.id
    and u.consumed_at is null;

  v_path := 'orders/' || v_order.id::text || '/'
    || replace(gen_random_uuid()::text, '-', '');

  insert into public.payment_proof_uploads (order_id, path, expires_at)
  values (v_order.id, v_path, v_expires_at);

  -- Build the Storage signing endpoint for the browser. This is not the
  -- signed URL itself: the client POSTs here (or uses createSignedUploadUrl)
  -- with the anon key. The response contains the short-lived signed URL/token.
  v_headers := coalesce(
    nullif(current_setting('request.headers', true), '')::jsonb,
    '{}'::jsonb
  );
  v_proto := coalesce(nullif(v_headers ->> 'x-forwarded-proto', ''), 'http');
  v_host := coalesce(nullif(v_headers ->> 'x-forwarded-host', ''), 'localhost');
  v_port := nullif(v_headers ->> 'x-forwarded-port', '');

  v_base_url := v_proto || '://' || v_host;

  if v_port is not null
     and v_port not in ('80', '443')
     and position(':' in v_host) = 0 then
    v_base_url := v_base_url || ':' || v_port;
  end if;

  v_upload_endpoint := v_base_url
    || '/storage/v1/object/upload/sign/payment-proofs/'
    || v_path;

  return jsonb_build_object(
    'bucket', 'payment-proofs',
    'path', v_path,
    'upload_endpoint', v_upload_endpoint,
    'expires_at', v_expires_at
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. submit_payment_proof(public_token, path)
--    Accepts only the active path issued for that exact order. Creates a
--    payment row when none exists, or updates the latest pending/rejected one.
--    All failures before the transition use order_not_payable (unknown token,
--    paid, proof_submitted, expired, cancelled) so the caller cannot probe.
-- ---------------------------------------------------------------------------
create or replace function public.submit_payment_proof(
  p_public_token uuid,
  p_path text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_upload public.payment_proof_uploads%rowtype;
  v_payment public.order_payments%rowtype;
  v_submitted_at timestamptz := now();
begin
  if p_public_token is null or p_path is null or btrim(p_path) = '' then
    raise exception 'proof_path_invalido: la ruta no pertenece a este pedido o expiro'
      using errcode = '22023';
  end if;

  select *
  into v_order
  from public.orders o
  where o.public_token = p_public_token
  for update;

  if not found then
    raise exception 'order_not_payable: el pedido no esta disponible para recibir comprobantes'
      using errcode = 'P0001';
  end if;

  if v_order.payment_status not in ('pending', 'rejected')
     or v_order.fulfillment_status = 'cancelled'
     or v_order.sale_id is not null
     or (v_order.expires_at is not null and v_order.expires_at <= now())
     or v_order.total <= 0 then
    raise exception 'order_not_payable: el pedido no esta disponible para recibir comprobantes'
      using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.order_payments op
    where op.order_id = v_order.id
      and op.status in ('paid', 'proof_submitted')
  ) then
    raise exception 'order_not_payable: el pedido no esta disponible para recibir comprobantes'
      using errcode = 'P0001';
  end if;

  select *
  into v_upload
  from public.payment_proof_uploads u
  where u.order_id = v_order.id
    and u.path = p_path
    and u.consumed_at is null
    and u.expires_at > now()
  for update;

  if not found then
    raise exception 'proof_path_invalido: la ruta no pertenece a este pedido o expiro'
      using errcode = '22023';
  end if;

  select *
  into v_payment
  from public.order_payments op
  where op.order_id = v_order.id
    and op.status in ('pending', 'rejected')
  order by op.created_at desc, op.id desc
  limit 1
  for update;

  if found then
    update public.order_payments
    set status = 'proof_submitted',
        proof_path = p_path,
        reject_reason = null,
        reviewed_by = null,
        reviewed_at = null
    where id = v_payment.id;
  else
    -- F1-06 does not persist the chosen payment method on orders yet. Until
    -- the checkout stores it, the proof is recorded as a manual transfer.
    insert into public.order_payments (
      order_id,
      provider,
      amount,
      status,
      proof_path
    )
    values (
      v_order.id,
      'manual_transfer',
      v_order.total,
      'proof_submitted',
      p_path
    );
  end if;

  update public.payment_proof_uploads
  set consumed_at = v_submitted_at
  where id = v_upload.id;

  update public.orders
  set payment_status = 'proof_submitted'
  where id = v_order.id;

  return jsonb_build_object(
    'order_number', v_order.order_number,
    'payment_status', 'proof_submitted',
    'proof_path', p_path,
    'submitted_at', v_submitted_at
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Grants: only the public RPCs are executable by anon. Direct table access
--    remains revoked. authenticated gets the same RPCs for staff tooling.
-- ---------------------------------------------------------------------------
revoke all on function public.get_order(uuid) from public;
revoke all on function public.create_proof_upload(uuid) from public;
revoke all on function public.submit_payment_proof(uuid, text) from public;

grant execute on function public.get_order(uuid) to anon, authenticated;
grant execute on function public.create_proof_upload(uuid) to anon, authenticated;
grant execute on function public.submit_payment_proof(uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Down migration (rollback) - uncomment to use
-- ---------------------------------------------------------------------------
-- drop policy if exists "anon_sign_payment_proofs" on storage.objects;
-- revoke all on function public.submit_payment_proof(uuid, text) from anon, authenticated;
-- revoke all on function public.create_proof_upload(uuid) from anon, authenticated;
-- revoke all on function public.get_order(uuid) from anon, authenticated;
-- drop function if exists public.submit_payment_proof(uuid, text);
-- drop function if exists public.create_proof_upload(uuid);
-- drop function if exists public.get_order(uuid);
-- revoke all on function private.can_upload_payment_proof(text) from anon;
-- drop function if exists private.can_upload_payment_proof(text);
-- drop schema if exists private;
-- drop table if exists public.payment_proof_uploads;
