create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Participant',
  role text not null default 'participant' check (role in ('participant', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), 'Participant'),
    'participant'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

insert into public.profiles (id, display_name, role)
select
  id,
  coalesce(nullif(raw_user_meta_data ->> 'display_name', ''), 'Participant'),
  'participant'
from auth.users
on conflict (id) do nothing;

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  prompt text not null,
  task_date date not null,
  task_type text not null check (task_type in ('text', 'mcq')),
  options text[] not null default '{}',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint tasks_options_match_type check (
    (task_type = 'mcq' and cardinality(options) >= 2)
    or (task_type = 'text' and cardinality(options) = 0)
  )
);

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  participant_id uuid not null references public.profiles (id) on delete cascade,
  answer text not null check (length(btrim(answer)) > 0),
  submitted_at timestamptz not null default now(),
  constraint answers_one_per_task unique (task_id, participant_id)
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.profiles (id) on delete cascade,
  question text not null check (length(btrim(question)) > 0),
  reply text,
  replied_at timestamptz,
  submitted_at timestamptz not null default now()
);

create index if not exists tasks_task_date_idx on public.tasks (task_date);
create index if not exists answers_participant_submitted_idx on public.answers (participant_id, submitted_at desc);
create index if not exists questions_participant_submitted_idx on public.questions (participant_id, submitted_at desc);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
  );
$$;

grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.answers to authenticated;
grant select, insert, update, delete on public.questions to authenticated;

alter table public.profiles enable row level security;
alter table public.tasks enable row level security;
alter table public.answers enable row level security;
alter table public.questions enable row level security;

drop policy if exists "Users can read their own profile or admins can read all" on public.profiles;
create policy "Users can read their own profile or admins can read all"
on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Authenticated users can read tasks" on public.tasks;
create policy "Authenticated users can read tasks"
on public.tasks for select to authenticated
using (true);

drop policy if exists "Admins can insert tasks" on public.tasks;
create policy "Admins can insert tasks"
on public.tasks for insert to authenticated
with check ((select public.is_admin()));

drop policy if exists "Admins can update tasks" on public.tasks;
create policy "Admins can update tasks"
on public.tasks for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "Admins can delete tasks" on public.tasks;
create policy "Admins can delete tasks"
on public.tasks for delete to authenticated
using ((select public.is_admin()));

drop policy if exists "Participants and admins can read answers" on public.answers;
create policy "Participants and admins can read answers"
on public.answers for select to authenticated
using (participant_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Participants can submit their own unlocked task answers" on public.answers;
create policy "Participants can submit their own unlocked task answers"
on public.answers for insert to authenticated
with check (
  participant_id = (select auth.uid())
  and exists (
    select 1
    from public.tasks t
    where t.id = task_id
      and t.task_date <= (timezone('Asia/Kolkata', now()))::date
  )
);

drop policy if exists "Admins can update answers" on public.answers;
create policy "Admins can update answers"
on public.answers for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "Admins can delete answers" on public.answers;
create policy "Admins can delete answers"
on public.answers for delete to authenticated
using ((select public.is_admin()));

drop policy if exists "Participants and admins can read questions" on public.questions;
create policy "Participants and admins can read questions"
on public.questions for select to authenticated
using (participant_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Participants can submit their own questions" on public.questions;
create policy "Participants can submit their own questions"
on public.questions for insert to authenticated
with check (participant_id = (select auth.uid()));

drop policy if exists "Admins can update questions" on public.questions;
create policy "Admins can update questions"
on public.questions for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "Admins can delete questions" on public.questions;
create policy "Admins can delete questions"
on public.questions for delete to authenticated
using ((select public.is_admin()));

-- Run after creating the admin user in Supabase Auth; replace the email first.
-- update public.profiles p
-- set role = 'admin'
-- from auth.users u
-- where u.id = p.id and lower(u.email) = lower('admin@example.com');
