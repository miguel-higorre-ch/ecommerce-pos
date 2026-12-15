-- F1-23: anti-abuse support for the storefront orders endpoint.
--
-- 1. create_order stops being callable with the public anon/authenticated keys.
--    The Lambda is now the only entry point, so captcha and rate limits cannot
--    be bypassed by calling Supabase directly with the keys shipped to the
--    browser.
-- 2. The Lambda calls create_order with the service-role key, which lives only
--    in the Lambda environment (D-14).
-- 3. Fixed-window rate-limit buckets live in the private schema and are
--    consumed through a security-definer RPC granted only to service_role.

-- ---------------------------------------------------------------------------
-- 1. create_order permissions
-- ---------------------------------------------------------------------------
revoke all on function public.create_order(jsonb, text) from public;
revoke execute on function public.create_order(jsonb, text) from anon, authenticated;
grant execute on function public.create_order(jsonb, text) to service_role;

-- ---------------------------------------------------------------------------
-- 2. Private rate-limit storage
-- ---------------------------------------------------------------------------
create table private.order_rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null check (hits > 0),
  primary key (bucket, window_start)
);

comment on table private.order_rate_limits is
  'F1-23 fixed-window counters for the storefront orders endpoint. Never exposed through the Data API.';

create index order_rate_limits_window_idx
  on private.order_rate_limits (window_start);

alter table private.order_rate_limits enable row level security;

revoke all on table private.order_rate_limits from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Atomic counter consumption
-- ---------------------------------------------------------------------------
create or replace function public.consume_order_rate_limit(
  p_bucket text,
  p_limit integer,
  p_window_seconds integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_window_start timestamptz;
  v_hits integer;
  v_retry_after integer;
begin
  if p_bucket is null or btrim(p_bucket) = '' or length(p_bucket) > 200 then
    raise exception 'rate limit bucket is required'
      using errcode = '22023';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 100000 then
    raise exception 'rate limit limit is out of range'
      using errcode = '22023';
  end if;

  if p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'rate limit window is out of range'
      using errcode = '22023';
  end if;

  v_window_start := to_timestamp(
    floor(extract(epoch from v_now) / p_window_seconds) * p_window_seconds
  );

  insert into private.order_rate_limits (bucket, window_start, hits)
  values (p_bucket, v_window_start, 1)
  on conflict (bucket, window_start)
  do update set hits = private.order_rate_limits.hits + 1
  returning hits into v_hits;

  -- Opportunistic cleanup keeps the table small without a scheduled job.
  -- It also runs on denied requests so a sustained attack cannot pin old rows.
  delete from private.order_rate_limits
  where window_start < v_now - interval '1 day';

  if v_hits > p_limit then
    v_retry_after := greatest(
      1,
      ceil(
        extract(epoch from (v_window_start + make_interval(secs => p_window_seconds) - v_now))
      )::integer
    );

    return jsonb_build_object(
      'allowed', false,
      'retry_after_seconds', v_retry_after
    );
  end if;

  return jsonb_build_object(
    'allowed', true,
    'retry_after_seconds', 0
  );
end;
$$;

comment on function public.consume_order_rate_limit(text, integer, integer) is
  'F1-23 service-role-only fixed-window rate limiter for the orders endpoint.';

revoke all on function public.consume_order_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_order_rate_limit(text, integer, integer)
  to service_role;

-- ---------------------------------------------------------------------------
-- Down migration (manual)
-- ---------------------------------------------------------------------------
-- revoke execute on function public.consume_order_rate_limit(text, integer, integer) from service_role;
-- drop function if exists public.consume_order_rate_limit(text, integer, integer);
-- drop table if exists private.order_rate_limits;
-- revoke execute on function public.create_order(jsonb, text) from service_role;
-- grant execute on function public.create_order(jsonb, text) to anon, authenticated;
