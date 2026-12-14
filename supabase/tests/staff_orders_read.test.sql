-- F1-18 acceptance tests for authenticated staff reads.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

select is(
  has_table_privilege('authenticated', 'public.orders', 'SELECT'),
  true,
  'authenticated role can select orders'
);
select is(
  has_table_privilege('authenticated', 'public.order_payments', 'SELECT'),
  true,
  'authenticated role can select order payments'
);
select is(
  has_table_privilege('anon', 'public.orders', 'SELECT'),
  false,
  'anon role cannot select orders'
);
select is(
  has_table_privilege('anon', 'public.order_payments', 'SELECT'),
  false,
  'anon role cannot select order payments'
);

select * from finish();
rollback;
