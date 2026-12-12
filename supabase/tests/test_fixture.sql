begin;

create extension if not exists pgtap with schema extensions;

select plan(1);

-- Test fixtures
insert into public.categories (name) values ('CreateOrder Test Category');
insert into public.brands (name) values ('CreateOrder Test Brand');
insert into public.units_of_measure (name, abbreviation, allows_fraction)
values ('CO Test Metro', 'CO_M', true),
       ('CO Test Pieza', 'CO_PZA', false);

select is(1, 1, 'fixtures work');

select * from finish();
rollback;