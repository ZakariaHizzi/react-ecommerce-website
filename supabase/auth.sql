-- ============================================================================
-- User profiles & roles
--
-- Every Supabase Auth user gets a profile row automatically:
--   role = 'user'  (default for every new signup, regardless of metadata)
--   role = 'admin' (set manually in Supabase, or by an admin on /admin)
--
-- Run this in the Supabase Dashboard -> SQL Editor (supabase/setup.sql already
-- includes it), or apply it with the Management API via `npm run db:setup`.
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  first_name text not null default '',
  last_name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'One row per auth user. New users always start with role = user; admins can be set in Supabase or via set_user_role().';

-- Create a profile automatically for each new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, first_name, last_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'first_name', new.raw_user_meta_data ->> 'firstName', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', new.raw_user_meta_data ->> 'lastName', ''),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- Backfill profiles for accounts that already exist.
insert into public.profiles (id, email, first_name, last_name, role)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data ->> 'first_name', u.raw_user_meta_data ->> 'firstName', ''),
  coalesce(u.raw_user_meta_data ->> 'last_name', u.raw_user_meta_data ->> 'lastName', ''),
  'user'
from auth.users u
on conflict (id) do nothing;

-- Keep updated_at fresh.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- Helpers -------------------------------------------------------------------

-- True when the current authenticated user is an admin.
-- SECURITY DEFINER so it can read public.profiles without RLS recursion.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- Admins can change another user's role. Regular users cannot change roles.
create or replace function public.set_user_role(p_user_id uuid, p_role text)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_profile public.profiles;
begin
  if not public.is_admin() then
    raise exception 'Only admins can change user roles.' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'User id is required.' using errcode = '22023';
  end if;

  if p_role is null or p_role not in ('user', 'admin') then
    raise exception 'Invalid role. Allowed roles are user and admin.' using errcode = '22023';
  end if;

  if p_user_id = auth.uid() then
    raise exception 'You cannot change your own role.' using errcode = '22023';
  end if;

  update public.profiles
  set role = p_role
  where id = p_user_id
  returning * into updated_profile;

  if not found then
    raise exception 'User profile not found.' using errcode = 'P0002';
  end if;

  return updated_profile;
end;
$$;

-- Permissions & RLS ---------------------------------------------------------

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile or admins can view all" on public.profiles;
create policy "Users can view own profile or admins can view all"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()) or public.is_admin());

-- Users can update only their own first/last name. Role changes still go
-- through set_user_role(), and email/role cannot be edited from the app.
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (first_name, last_name) on table public.profiles to authenticated;
grant all on table public.profiles to service_role;

revoke all on function public.set_user_role(uuid, text) from public, anon;
grant execute on function public.set_user_role(uuid, text) to authenticated, service_role;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

-- Trigger functions are only invoked by triggers, never directly over the API.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;

-- Ask PostgREST to pick up the new table, policies and functions immediately.
notify pgrst, 'reload schema';
