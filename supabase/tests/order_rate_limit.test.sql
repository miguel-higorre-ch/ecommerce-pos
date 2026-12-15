-- F1-23 acceptance tests: orders endpoint rate limiter
-- Run with: npx supabase test db supabase/tests/order_rate_limit.test.sql
begin;

create extension if not exists pgtap with schema extensions;

select plan(10);

-- The private table is never reachable from the browser-facing roles.
select is(
  has_table_privilege('anon', 'private.order_rate_limits', 'select'),
  false,
  'anon cannot read the rate-limit table'
);
select is(
  has_table_privilege('authenticated', 'private.order_rate_limits', 'select'),
  false,
  'authenticated cannot read the rate-limit table'
);
select is(
  has_function_privilege('anon', 'public.consume_order_rate_limit(text,integer,integer)', 'execute'),
  false,
  'anon cannot consume rate-limit buckets'
);
select is(
  has_function_privilege('authenticated', 'public.consume_order_rate_limit(text,integer,integer)', 'execute'),
  false,
  'authenticated cannot consume rate-limit buckets'
);

-- Two requests fit in the window, the third is rejected.
select is(
  public.consume_order_rate_limit('test:f1-23-bucket', 2, 600),
  '{"allowed": true, "retry_after_seconds": 0}'::jsonb,
  'first request is allowed'
);
select is(
  public.consume_order_rate_limit('test:f1-23-bucket', 2, 600),
  '{"allowed": true, "retry_after_seconds": 0}'::jsonb,
  'second request is allowed'
);

select is(
  (public.consume_order_rate_limit('test:f1-23-bucket', 2, 600)->>'allowed')::boolean,
  false,
  'third request is rejected'
);
select ok(
  (public.consume_order_rate_limit('test:f1-23-bucket', 2, 600)->>'retry_after_seconds')::integer
    between 1 and 600,
  'rejection reports a retry delay inside the window'
);

-- Different buckets are independent.
select is(
  public.consume_order_rate_limit('test:f1-23-other-bucket', 1, 600),
  '{"allowed": true, "retry_after_seconds": 0}'::jsonb,
  'a different bucket keeps its own counter'
);

-- Invalid limits are rejected instead of silently disabling the limiter.
select throws_ok(
  $$ select public.consume_order_rate_limit('test:f1-23-invalid', 0, 600); $$,
  '22023',
  'rate limit limit is out of range',
  'non-positive limits are rejected'
);

select * from finish();
rollback;
