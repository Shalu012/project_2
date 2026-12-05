-- Run this in the Supabase SQL Editor after creating the admin Auth user.
-- Replace the email in both places if your admin account uses a different address.
with admin_account as (
  select id
  from auth.users
  where lower(email) = lower('admin@christmas.local')
)
update public.profiles as profile
set role = 'admin'
from admin_account
where profile.id = admin_account.id;

select auth_user.email, profile.display_name, profile.role
from auth.users as auth_user
join public.profiles as profile on profile.id = auth_user.id
where lower(auth_user.email) = lower('admin@christmas.local');
