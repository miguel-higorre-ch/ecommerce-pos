begin;

create extension if not exists pgtap with schema extensions;

select plan(2);

-- Test fixtures
insert into public.categories (name) values ('CreateOrder Test Category 2');
insert into public.brands (name) values ('CreateOrder Test Brand 2');
insert into public.units_of_measure (name, abbreviation, allows_fraction)
values ('CO Test Metro 2', 'CO_M2', true),
       ('CO Test Pieza 2', 'CO_PZA2', false);

select is(1, 1, 'fixtures work');

do $$
begin
  perform ok(true, 'do block works');
end $$;

select * from finish();
rollback;