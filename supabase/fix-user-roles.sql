-- Fix: users created by the admin/focal screens got role 'student' and no department.
-- Cause: Supabase saves app_metadata (role, department_id) AFTER the insert trigger runs.
-- Run this once in Supabase > SQL Editor. Safe to run more than once.

-- 1) Keep profiles in sync whenever app_metadata role/department changes.
create or replace function public.sync_profile_from_auth() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.raw_app_meta_data->>'role') is distinct from (old.raw_app_meta_data->>'role')
     and (new.raw_app_meta_data->>'role') is not null then
    update public.profiles set role = (new.raw_app_meta_data->>'role')::public.user_role where id = new.id;
  end if;
  if (new.raw_app_meta_data->>'department_id') is distinct from (old.raw_app_meta_data->>'department_id')
     and nullif(new.raw_app_meta_data->>'department_id', '') is not null then
    update public.profiles set department_id = (new.raw_app_meta_data->>'department_id')::uuid where id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_meta_updated on auth.users;
create trigger on_auth_user_meta_updated
  after update of raw_app_meta_data on auth.users
  for each row execute function public.sync_profile_from_auth();

-- 2) Repair users that were already created with the wrong role/department.
update public.profiles p
set role = coalesce((u.raw_app_meta_data->>'role')::public.user_role, p.role),
    department_id = coalesce(nullif(u.raw_app_meta_data->>'department_id', '')::uuid, p.department_id)
from auth.users u
where u.id = p.id
  and p.role <> 'super_admin'
  and (u.raw_app_meta_data ? 'role' or u.raw_app_meta_data ? 'department_id');

-- Check: should list focal persons and students with their department.
select p.email, p.role, d.name as department
from public.profiles p left join public.departments d on d.id = p.department_id
order by p.role, p.email;
