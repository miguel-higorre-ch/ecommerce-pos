-- Row Level Security baseline for profiles.
alter table public.profiles enable row level security;
alter table public.profiles force row level security;

-- Security-definer helper avoids recursive RLS when policies need the caller's role.
-- Returns NULL for inactive or missing users, which denies everything downstream.
create or replace function public.current_user_role()
returns public.app_role
language sql
stable
security definer
set search_path = public
as $$
  select p.role
  from public.profiles p
  where p.id = auth.uid()
    and p.is_active = true;
$$;

revoke all on function public.current_user_role() from public;
grant execute on function public.current_user_role() to authenticated;

revoke all on public.profiles from anon;
grant select, update on public.profiles to authenticated;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists profiles_select_admin on public.profiles;
create policy profiles_select_admin
  on public.profiles
  for select
  to authenticated
  using (public.current_user_role() = 'ADMIN');

drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin
  on public.profiles
  for update
  to authenticated
  using (public.current_user_role() = 'ADMIN')
  with check (public.current_user_role() = 'ADMIN');

-- No insert/delete policies: profiles are created by the auth trigger and never
-- deleted from the application. Role changes are ADMIN-only through the update policy.
