-- Cash data is read-only for clients; all writes go through security-definer RPCs.
alter table public.cash_registers enable row level security;
alter table public.cash_sessions enable row level security;
alter table public.cash_movements enable row level security;

revoke all on public.cash_registers from anon, authenticated;
revoke all on public.cash_sessions from anon, authenticated;
revoke all on public.cash_movements from anon, authenticated;

grant select on public.cash_registers to authenticated;
grant select on public.cash_sessions to authenticated;
grant select on public.cash_movements to authenticated;

drop policy if exists cash_registers_select on public.cash_registers;
create policy cash_registers_select
  on public.cash_registers
  for select
  to authenticated
  using (public.current_user_role() is not null);

drop policy if exists cash_sessions_select on public.cash_sessions;
create policy cash_sessions_select
  on public.cash_sessions
  for select
  to authenticated
  using (
    public.current_user_role() in ('ADMIN', 'MANAGER', 'CASHIER')
    and (
      public.current_user_role() in ('ADMIN', 'MANAGER')
      or opened_by = auth.uid()
    )
  );

drop policy if exists cash_movements_select on public.cash_movements;
create policy cash_movements_select
  on public.cash_movements
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.cash_sessions s
      where s.id = cash_movements.session_id
        and (
          public.current_user_role() in ('ADMIN', 'MANAGER')
          or (public.current_user_role() = 'CASHIER' and s.opened_by = auth.uid())
        )
    )
  );
