-- F1-19 acceptance tests for staff order detail reads.
begin;
create extension if not exists pgtap with schema extensions;
select plan(2);

select is(
  has_table_privilege('authenticated', 'public.order_items', 'SELECT'),
  true,
  'authenticated role can select order items'
);
select is(
  has_table_privilege('anon', 'public.order_items', 'SELECT'),
  false,
  'anon role cannot select order items'
);

select * from finish();
rollback;
