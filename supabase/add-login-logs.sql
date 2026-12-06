create table if not exists public.login_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  browser_name text not null check (
    browser_name in ('Samsung Internet', 'Edge', 'Opera', 'Firefox', 'Chrome', 'Safari', 'Other')
  ),
  os_name text not null check (
    os_name in ('Windows', 'Android', 'iOS', 'macOS', 'Linux', 'Other')
  ),
  logged_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists login_logs_logged_at_idx
  on public.login_logs (logged_at desc);

alter table public.login_logs enable row level security;

grant select on public.login_logs to authenticated;
grant insert (user_id, browser_name, os_name) on public.login_logs to authenticated;
grant update (read_at) on public.login_logs to authenticated;

drop policy if exists "Likhitha can record her own login" on public.login_logs;
drop policy if exists "Participants can record their own login" on public.login_logs;
create policy "Participants can record their own login"
on public.login_logs for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'participant'
  )
);

drop policy if exists "Admins can read login logs" on public.login_logs;
create policy "Admins can read login logs"
on public.login_logs for select to authenticated
using ((select public.is_admin()));

drop policy if exists "Admins can mark login logs as read" on public.login_logs;
create policy "Admins can mark login logs as read"
on public.login_logs for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'login_logs'
  ) then
    execute 'alter publication supabase_realtime add table public.login_logs';
  end if;
end;
$$;
